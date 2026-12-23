import {
  AuthorizationError,
  authorizationErrorRedirect,
  type AuthRequest,
  type OAuthHelpers,
  OAuthProvider,
} from "@cloudflare/workers-oauth-provider";
import type { KVNamespace } from "@cloudflare/workers-types";
import { Actor } from "@noteit/domain/current-actor.context";
import { HttpStatus } from "@noteit/domain/http-status";
import { AttachmentPathPrefix } from "@noteit/domain/note/attachment-path";
import { type LoginIdentityId, loginIdentityId } from "@noteit/domain/user/login-identity.id";
import type { Profile } from "@noteit/domain/user/profile";
import type { UserId } from "@noteit/domain/user/user.id";
import * as Schema from "effect/Schema";
import * as Option from "effect/Option";
import { ActorHeader, encodeActor } from "../actor-header.ts";
import { BrowserSignInPath, BrowserSignOutPath, makeBrowserSignIn } from "./browser-sign-in.ts";
import { consentPage, errorPage } from "./consent-page.ts";
import type { LoginProvider } from "./login-provider.ts";
import { pkce } from "./pkce.ts";

export interface NoteitOAuthOptions {
  readonly loginProviders: ReadonlyArray<LoginProvider>;
  readonly signIn: (loginIdentity: LoginIdentityId, profile: Profile) => Promise<UserId>;
  readonly api: (request: Request) => Promise<Response>;
  readonly rateLimit: (key: string) => Promise<boolean>;
  readonly attachment: (actor: Actor, request: Request) => Promise<Response>;
  readonly now?: () => number;
}

export interface NoteitOAuthEnv {
  readonly OAUTH_KV: KVNamespace;
}

const ResourcePath = "/mcp";
const RpcPath = "/mcp/rpc";
const RateLimitedPaths = new Set([
  "/register",
  "/authorize",
  "/callback",
  "/token",
  BrowserSignInPath,
]);

const Upstream = Schema.Struct({ provider: Schema.String, codeVerifier: Schema.String });
const decodeUpstream = Schema.decodeUnknownSync(Upstream);
const decodeActor = Schema.decodeUnknownSync(Actor);

type Env = NoteitOAuthEnv & { readonly OAUTH_PROVIDER?: OAuthHelpers };

const helpers = (env: Env) => {
  if (env.OAUTH_PROVIDER === undefined)
    throw new Error("OAuthProvider sets env.OAUTH_PROVIDER before calling the default handler");
  return env.OAUTH_PROVIDER;
};

const html = (body: string, status: number, headers = new Headers()) => {
  headers.set("content-type", "text/html; charset=utf-8");
  return new Response(body, { status, headers });
};

const callbackUri = (request: Request) => new URL("/callback", request.url).toString();

const redirect = (location: string, headers = new Headers()) => {
  headers.set("location", location);
  return new Response(null, { status: HttpStatus.Found, headers });
};

const authorizationFailed = (error: unknown) => {
  if (error instanceof AuthorizationError) {
    return error.redirectTo === undefined
      ? html(errorPage(error.description), HttpStatus.BadRequest)
      : redirect(error.redirectTo);
  }
  throw error;
};

export const makeNoteitOAuth = (options: NoteitOAuthOptions) => {
  const providers = new Map<string, LoginProvider>(
    options.loginProviders.map((provider) => [provider.id, provider]),
  );
  const browserSignIn = makeBrowserSignIn({
    providers,
    signIn: options.signIn,
    now: options.now ?? Date.now,
    callbackUri,
  });

  const authorize = async (request: Request, env: Env): Promise<Response> => {
    const oauth = helpers(env);
    if (request.method === "GET") {
      let authRequest: AuthRequest;
      try {
        authRequest = await oauth.parseAuthRequest(request);
      } catch (error) {
        return authorizationFailed(error);
      }
      const consent = await oauth.beginConsent(authRequest);
      const description = await oauth.describeConsent(authRequest);
      return html(
        consentPage({ description, handle: consent.handle, providers: options.loginProviders }),
        HttpStatus.Ok,
        consent.headers,
      );
    }
    if (request.method !== "POST")
      return new Response("Method Not Allowed", { status: HttpStatus.MethodNotAllowed });
    const form = await request.formData();
    const handle = String(form.get("handle") ?? "");
    const provider = providers.get(String(form.get("provider") ?? ""));
    try {
      if (provider === undefined) {
        const denied = await oauth.denyConsent(request, handle);
        return new Response(null, { status: HttpStatus.Found, headers: denied.headers });
      }
      const approved = await oauth.approveConsent(request, handle);
      const { codeVerifier, codeChallenge } = await pkce();
      const upstream = await oauth.beginUpstream(approved.request, {
        data: { provider: provider.id, codeVerifier },
        headers: approved.headers,
      });
      return redirect(
        provider.authorizeUrl({
          state: upstream.state,
          redirectUri: callbackUri(request),
          codeChallenge,
        }),
        upstream.headers,
      );
    } catch (error) {
      return authorizationFailed(error);
    }
  };

  const callback = async (request: Request, env: Env): Promise<Response> => {
    const oauth = helpers(env);
    let resumed: Awaited<ReturnType<OAuthHelpers["finishUpstream"]>>;
    try {
      resumed = await oauth.finishUpstream(request);
    } catch (error) {
      return authorizationFailed(error);
    }
    const params = new URL(request.url).searchParams;
    const { provider: providerId, codeVerifier } = decodeUpstream(resumed.data);
    const provider = providers.get(providerId);
    const code = params.get("code");
    if (params.get("error") !== null || code === null || provider === undefined) {
      return redirect(
        authorizationErrorRedirect(resumed.request, "access_denied"),
        resumed.headers,
      );
    }
    const identity = await provider.identify({
      code,
      codeVerifier,
      redirectUri: callbackUri(request),
    });
    if (identity._tag === "LoginFailed") {
      return redirect(
        authorizationErrorRedirect(resumed.request, "access_denied", identity.reason),
        resumed.headers,
      );
    }
    const userId = await options.signIn(
      loginIdentityId(provider.id, identity.id),
      identity.profile,
    );
    const client = await oauth.lookupClient(resumed.request.clientId);
    const actor: Actor = {
      userId,
      client: {
        id: resumed.request.clientId,
        name: client?.clientName ?? resumed.request.clientId,
      },
    };
    const { redirectTo } = await oauth.completeAuthorization({
      request: resumed.request,
      userId,
      metadata: { provider: provider.id },
      scope: resumed.request.scope,
      props: actor,
    });
    return redirect(redirectTo, resumed.headers);
  };

  const defaultHandler = {
    fetch: (request: Request, env: Env) => {
      const path = new URL(request.url).pathname;
      if (path === "/authorize") return authorize(request, env);
      if (path === "/callback" && request.method === "GET") return callback(request, env);
      return Promise.resolve(new Response("Not Found", { status: HttpStatus.NotFound }));
    },
  };

  const withActor = (request: Request, actor: Actor) => {
    const headers = new Headers(request.headers);
    headers.set(ActorHeader, encodeActor(actor));
    return options.api(new Request(request, { headers }));
  };

  const apiHandler = {
    fetch: (request: Request, _env: Env, ctx: { readonly props: unknown }) =>
      withActor(request, decodeActor(ctx.props)),
  };

  const providersByOrigin = new Map<string, OAuthProvider<Env>>();
  const providerFor = (origin: string) => {
    let provider = providersByOrigin.get(origin);
    if (provider === undefined) {
      provider = new OAuthProvider<Env>({
        apiRoute: ResourcePath,
        apiHandler,
        defaultHandler,
        authorizeEndpoint: "/authorize",
        tokenEndpoint: "/token",
        clientRegistrationEndpoint: "/register",
        resourceMetadata: {
          resource: `${origin}${ResourcePath}`,
          authorization_servers: [origin],
          resource_name: "noteit",
        },
      });
      providersByOrigin.set(origin, provider);
    }
    return provider;
  };

  return {
    fetch: async (request: Request, env: NoteitOAuthEnv): Promise<Response> => {
      const url = new URL(request.url);
      if (RateLimitedPaths.has(url.pathname)) {
        const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
        if (!(await options.rateLimit(ip)))
          return new Response("Too Many Requests", { status: HttpStatus.TooManyRequests });
      }
      const kv = env.OAUTH_KV;
      if (url.pathname === BrowserSignInPath && request.method === "GET")
        return browserSignIn.start(request, kv);
      if (url.pathname === BrowserSignOutPath && request.method === "POST")
        return browserSignIn.signOut(request, kv);
      if (url.pathname === "/callback" && request.method === "GET") {
        const pending = await browserSignIn.pendingFor(request, kv);
        if (Option.isSome(pending)) return browserSignIn.finish(request, kv, pending.value);
      }
      if (url.pathname.startsWith(AttachmentPathPrefix) && request.method === "GET") {
        const actor = await browserSignIn.actorFor(request, kv);
        return Option.isSome(actor)
          ? options.attachment(actor.value, request)
          : new Response("Unauthorized", { status: HttpStatus.Unauthorized });
      }
      if (url.pathname.startsWith(RpcPath) && !request.headers.has("authorization")) {
        const actor = await browserSignIn.actorFor(request, kv);
        if (Option.isSome(actor)) return withActor(request, actor.value);
      }
      const ctx: Pick<ExecutionContext, "props" | "waitUntil" | "passThroughOnException"> = {
        props: {},
        waitUntil: () => {},
        passThroughOnException: () => {},
      };
      // OAuthProvider only assigns ctx.props and passes ctx to the handlers, but its type asks
      // for a full ExecutionContext, whose props is readonly.
      // oxlint-disable-next-line typescript/consistent-type-assertions
      return providerFor(url.origin).fetch(request, env, ctx as ExecutionContext);
    },
  };
};
