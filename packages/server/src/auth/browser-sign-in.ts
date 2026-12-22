import type { KVNamespace } from "@cloudflare/workers-types";
import type { Actor } from "@noteit/domain/current-actor.context";
import { HttpStatus } from "@noteit/domain/http-status";
import { type LoginIdentityId, loginIdentityId } from "@noteit/domain/user/login-identity.id";
import type { Profile } from "@noteit/domain/user/profile";
import { UserId } from "@noteit/domain/user/user.id";
import * as Duration from "effect/Duration";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { errorPage } from "./consent-page.ts";
import type { LoginProvider } from "./login-provider.ts";
import { base64Url, pkce } from "./pkce.ts";

export const BrowserSignInPath = "/browser-sign-in";
export const BrowserSignOutPath = "/browser-sign-out";
export const SignInPagePath = "/sign-in";

export const WebAppClient = { id: "noteit-web", name: "noteit web app" } as const;

// The __Host- prefix makes browsers refuse the cookie unless it is Secure, has Path=/ and no Domain.
const CookieName = "__Host-noteit-browser-sign-in";
const StateCookieName = "__Host-noteit-browser-sign-in-state";

const Lifetime = Duration.days(30);
const PendingLifetime = Duration.minutes(10);
const IdBytes = 32;

const BrowserSignIn = Schema.Struct({ userId: UserId, expiresAt: Schema.Number });
const Pending = Schema.Struct({
  provider: Schema.String,
  codeVerifier: Schema.String,
  returnTo: Schema.String,
});
const decodeBrowserSignIn = Schema.decodeUnknownOption(Schema.fromJsonString(BrowserSignIn));
const decodePending = Schema.decodeUnknownOption(Schema.fromJsonString(Pending));

const signInKey = (id: string) => `browser-sign-in:${id}`;
const pendingKey = (state: string) => `browser-sign-in-pending:${state}`;

const seconds = (duration: Duration.Duration) => Math.floor(Duration.toSeconds(duration));

const cookieOf = (request: Request, name: string): string | undefined => {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at !== -1 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return undefined;
};

const setCookie = (name: string, value: string, sameSite: "Strict" | "Lax", maxAge: number) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=${sameSite}; Max-Age=${maxAge}`;

const clearCookie = (name: string, sameSite: "Strict" | "Lax") => setCookie(name, "", sameSite, 0);

const samePath = (returnTo: string | null) =>
  returnTo !== null &&
  returnTo.startsWith("/") &&
  !returnTo.startsWith("//") &&
  !returnTo.startsWith("/\\")
    ? returnTo
    : "/";

const redirect = (location: string, headers = new Headers()) => {
  headers.set("location", location);
  return new Response(null, { status: HttpStatus.Found, headers });
};

const badRequest = (message: string, headers = new Headers()) => {
  headers.set("content-type", "text/html; charset=utf-8");
  return new Response(errorPage(message), { status: HttpStatus.BadRequest, headers });
};

export interface BrowserSignInOptions {
  readonly providers: ReadonlyMap<string, LoginProvider>;
  readonly signIn: (loginIdentity: LoginIdentityId, profile: Profile) => Promise<UserId>;
  readonly now: () => number;
  readonly callbackUri: (request: Request) => string;
}

export const makeBrowserSignIn = (options: BrowserSignInOptions) => {
  const start = async (request: Request, kv: KVNamespace): Promise<Response> => {
    const params = new URL(request.url).searchParams;
    const provider = options.providers.get(params.get("provider") ?? "");
    if (provider === undefined) return badRequest("Unknown login provider.");
    const state = base64Url(crypto.getRandomValues(new Uint8Array(IdBytes)));
    const { codeVerifier, codeChallenge } = await pkce();
    await kv.put(
      pendingKey(state),
      JSON.stringify({
        provider: provider.id,
        codeVerifier,
        returnTo: samePath(params.get("returnTo")),
      }),
      { expirationTtl: seconds(PendingLifetime) },
    );
    const headers = new Headers();
    headers.append(
      "set-cookie",
      setCookie(StateCookieName, state, "Lax", seconds(PendingLifetime)),
    );
    return redirect(
      provider.authorizeUrl({ state, redirectUri: options.callbackUri(request), codeChallenge }),
      headers,
    );
  };

  const pendingFor = async (request: Request, kv: KVNamespace) => {
    const state = new URL(request.url).searchParams.get("state");
    if (state === null) return Option.none();
    return decodePending(await kv.get(pendingKey(state))).pipe(
      Option.map((pending) => ({ state, pending })),
    );
  };

  const finish = async (
    request: Request,
    kv: KVNamespace,
    { state, pending }: { readonly state: string; readonly pending: typeof Pending.Type },
  ): Promise<Response> => {
    await kv.delete(pendingKey(state));
    const headers = new Headers();
    headers.append("set-cookie", clearCookie(StateCookieName, "Lax"));
    if (cookieOf(request, StateCookieName) !== state)
      return badRequest("This sign-in didn't start in this browser. Try again.", headers);
    const failed = () =>
      redirect(
        `${SignInPagePath}?${new URLSearchParams({ returnTo: pending.returnTo, failed: "" })}`,
        headers,
      );
    const params = new URL(request.url).searchParams;
    const provider = options.providers.get(pending.provider);
    const code = params.get("code");
    if (params.get("error") !== null || code === null || provider === undefined) return failed();
    const identity = await provider.identify({
      code,
      codeVerifier: pending.codeVerifier,
      redirectUri: options.callbackUri(request),
    });
    if (identity._tag === "LoginFailed") return failed();
    const userId = await options.signIn(
      loginIdentityId(provider.id, identity.id),
      identity.profile,
    );
    const id = base64Url(crypto.getRandomValues(new Uint8Array(IdBytes)));
    await kv.put(
      signInKey(id),
      JSON.stringify({ userId, expiresAt: options.now() + Duration.toMillis(Lifetime) }),
      { expirationTtl: seconds(Lifetime) },
    );
    headers.append("set-cookie", setCookie(CookieName, id, "Strict", seconds(Lifetime)));
    return redirect(pending.returnTo, headers);
  };

  const actorFor = async (request: Request, kv: KVNamespace): Promise<Option.Option<Actor>> => {
    const id = cookieOf(request, CookieName);
    if (id === undefined || id === "") return Option.none();
    return decodeBrowserSignIn(await kv.get(signInKey(id))).pipe(
      Option.filter(({ expiresAt }) => options.now() < expiresAt),
      Option.map(({ userId }) => ({ userId, client: WebAppClient })),
    );
  };

  const signOut = async (request: Request, kv: KVNamespace): Promise<Response> => {
    const from = request.headers.get("origin");
    if (from !== null && from !== new URL(request.url).origin)
      return new Response("Forbidden", { status: HttpStatus.Forbidden });
    const id = cookieOf(request, CookieName);
    if (id !== undefined && id !== "") await kv.delete(signInKey(id));
    const headers = new Headers();
    headers.append("set-cookie", clearCookie(CookieName, "Strict"));
    return redirect(SignInPagePath, headers);
  };

  return { start, pendingFor, finish, actorFor, signOut };
};
