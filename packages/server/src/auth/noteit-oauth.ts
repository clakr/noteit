import {
  AuthorizationError,
  authorizationErrorRedirect,
  type AuthRequest,
  type OAuthHelpers,
  OAuthProvider,
} from "@cloudflare/workers-oauth-provider";
import type { Actor } from "@noteit/domain/current-actor.context";
import { HttpStatus } from "@noteit/domain/http-status";
import { type LoginIdentityId, loginIdentityId } from "@noteit/domain/user/login-identity.id";
import type { UserId } from "@noteit/domain/user/user.id";
import * as Schema from "effect/Schema";
import { ActorHeader, encodeActor } from "../actor-header.ts";
import { consentPage, errorPage } from "./consent-page.ts";
import type { LoginProvider } from "./login-provider.ts";

export interface NoteitOAuthOptions {
  readonly loginProviders: ReadonlyArray<LoginProvider>;
  /** The user a login identity belongs to, created on its first sign-in (open signup). */
  readonly signIn: (loginIdentity: LoginIdentityId) => Promise<UserId>;
  /** Serves `/mcp` and `/mcp/rpc` once the request's token is valid, with the actor in {@link ActorHeader}. */
  readonly api: (request: Request) => Promise<Response>;
  /** Whether a sign-in or registration request from this key (the client's IP) may go ahead. */
  readonly rateLimit: (key: string) => Promise<boolean>;
}

export interface NoteitOAuthEnv {
  readonly OAUTH_KV: KVNamespace;
}

/** The one protected resource: MCP at `/mcp`, and the CLI's RPC at `/mcp/rpc` under it. */
const ResourcePath = "/mcp";
const RateLimitedPaths = new Set(["/register", "/authorize", "/callback", "/token"]);
const CodeVerifierBytes = 32;

const Upstream = Schema.Struct({ provider: Schema.String, codeVerifier: Schema.String });
const decodeUpstream = Schema.decodeUnknownSync(Upstream);

type Env = NoteitOAuthEnv & { readonly OAUTH_PROVIDER: OAuthHelpers };

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const pkce = async () => {
  const codeVerifier = base64Url(crypto.getRandomValues(new Uint8Array(CodeVerifierBytes)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier));
  return { codeVerifier, codeChallenge: base64Url(new Uint8Array(digest)) };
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

/** A failed authorization request: back to the client when that's safe, else a page. */
const authorizationFailed = (error: unknown) => {
  if (error instanceof AuthorizationError) {
    return error.redirectTo === undefined
      ? html(errorPage(error.description), HttpStatus.BadRequest)
      : redirect(error.redirectTo);
  }
  throw error;
};

/**
 * noteit's OAuth: one Worker that is both the authorization server and the
 * resource, with tokens in `OAUTH_KV`. Users sign in through a login provider,
 * and every agent client (the CLI included) registers its own OAuth client.
 * The resource is `<origin>/mcp`, so one token reaches MCP and the CLI's `/mcp/rpc`.
 */
export const makeNoteitOAuth = (options: NoteitOAuthOptions) => {
  const providers = new Map(options.loginProviders.map((provider) => [provider.id, provider]));

  const authorize = async (request: Request, env: Env): Promise<Response> => {
    const oauth = env.OAUTH_PROVIDER;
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
    const oauth = env.OAUTH_PROVIDER;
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
    const userId = await options.signIn(loginIdentityId(provider.id, identity.id));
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

  const apiHandler = {
    fetch: (request: Request, _env: Env, ctx: { readonly props: Actor }) => {
      const headers = new Headers(request.headers);
      headers.set(ActorHeader, encodeActor(ctx.props));
      return options.api(new Request(request, { headers }));
    },
  };

  const providersByOrigin = new Map<string, OAuthProvider<Env>>();
  const providerFor = (origin: string) => {
    let provider = providersByOrigin.get(origin);
    if (provider === undefined) {
      provider = new OAuthProvider<Env>({
        apiRoute: ResourcePath,
        apiHandler: apiHandler as never,
        defaultHandler: defaultHandler as never,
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
      const ctx = { props: {}, waitUntil: () => {}, passThroughOnException: () => {} };
      return providerFor(url.origin).fetch(request, env as Env, ctx as never);
    },
  };
};
