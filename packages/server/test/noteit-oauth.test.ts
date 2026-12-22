import { describe, expect, it } from "vitest";
import { ActorHeader } from "../src/actor-header.ts";
import { type LoginProvider, LoginProviderId } from "../src/auth/login-provider.ts";
import { makeNoteitOAuth } from "../src/auth/noteit-oauth.ts";
import { UserId } from "@noteit/domain/user/user.id";
import * as Schema from "effect/Schema";
import { MemoryKV } from "./memory-kv.ts";

const origin = "http://localhost:8787";
const resource = `${origin}/mcp`;
const redirectUri = "http://127.0.0.1:53682/callback";

const FakeProvider: LoginProvider = {
  id: LoginProviderId.make("fake"),
  name: "Fake",
  authorizeUrl: ({ state, redirectUri }) =>
    `https://login.example/authorize?state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
  identify: async ({ code }) =>
    code === "refused"
      ? { _tag: "LoginFailed", reason: "refused" }
      : { _tag: "SignedIn", id: code, name: `account ${code}` },
};

const setup = (options: { readonly rateLimit?: (key: string) => Promise<boolean> } = {}) => {
  const users = new Map<string, UserId>();
  const env = { OAUTH_KV: MemoryKV() };
  const oauth = makeNoteitOAuth({
    loginProviders: [FakeProvider],
    signIn: async (loginIdentity) => {
      const existing = users.get(loginIdentity);
      if (existing !== undefined) return existing;
      const userId = UserId.make(`user-${users.size + 1}`);
      users.set(loginIdentity, userId);
      return userId;
    },
    api: async (request) =>
      Response.json({
        path: new URL(request.url).pathname,
        actor: JSON.parse(request.headers.get(ActorHeader) ?? "null"),
      }),
    rateLimit: options.rateLimit ?? (async () => true),
  });
  const send = (path: string, init?: RequestInit) =>
    oauth.fetch(new Request(new URL(path, origin), init), env);
  return { send, users };
};

type Send = ReturnType<typeof setup>["send"];

const decodeRegistration = Schema.decodeUnknownSync(Schema.Struct({ client_id: Schema.String }));
const decodeToken = Schema.decodeUnknownSync(Schema.Struct({ access_token: Schema.String }));
const decodeActorEcho = Schema.decodeUnknownSync(Schema.Struct({ actor: Schema.Unknown }));
const decodeUserEcho = Schema.decodeUnknownSync(
  Schema.Struct({ actor: Schema.Struct({ userId: Schema.String }) }),
);
const decodePathEcho = Schema.decodeUnknownSync(Schema.Struct({ path: Schema.String }));

const browser = (send: Send) => {
  const cookies = new Map<string, string>();
  return async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (cookies.size > 0)
      headers.set("cookie", [...cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    const response = await send(path, { ...init, headers, redirect: "manual" });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ""] = cookie.split(";");
      const at = pair.indexOf("=");
      cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  };
};

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const register = async (send: Send, clientName: string) => {
  const response = await send("/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: clientName,
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  });
  expect(response.status).toBe(201);
  const { client_id } = decodeRegistration(await response.json());
  return client_id;
};

const startAuthorization = async (send: Send, clientId: string) => {
  const codeVerifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const codeChallenge = base64Url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier))),
  );
  const visit = browser(send);
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    state: "client-state",
    resource,
  });
  const page = await visit(`/authorize?${query}`);
  expect(page.status).toBe(200);
  const handle = /name="handle" value="([^"]+)"/.exec(await page.text())?.[1] ?? "";
  return { visit, handle, codeVerifier };
};

const signIn = async (send: Send, clientName: string, account: string) => {
  const clientId = await register(send, clientName);
  const { visit, handle, codeVerifier } = await startAuthorization(send, clientId);
  const toProvider = await visit("/authorize", {
    method: "POST",
    body: new URLSearchParams({ handle, provider: "fake" }),
  });
  expect(toProvider.status).toBe(302);
  const providerUrl = new URL(toProvider.headers.get("location")!);
  expect(providerUrl.origin).toBe("https://login.example");
  expect(providerUrl.searchParams.get("redirect_uri")).toBe(`${origin}/callback`);
  const state = providerUrl.searchParams.get("state")!;
  const back = await visit(`/callback?${new URLSearchParams({ code: account, state })}`);
  expect(back.status).toBe(302);
  const toClient = new URL(back.headers.get("location")!);
  expect(`${toClient.origin}${toClient.pathname}`).toBe(redirectUri);
  expect(toClient.searchParams.get("state")).toBe("client-state");
  const token = await send("/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: toClient.searchParams.get("code")!,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: codeVerifier,
      resource,
    }),
  });
  expect(token.status).toBe(200);
  const { access_token } = decodeToken(await token.json());
  return { clientId, accessToken: access_token };
};

const callMcp = (send: Send, accessToken: string, headers: Record<string, string> = {}) =>
  send("/mcp", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, ...headers },
    body: "{}",
  });

describe("discovery, as Claude.ai probes it", () => {
  it("serves protected resource metadata at the path-suffixed URL it tries first", async () => {
    const { send } = setup();
    const response = await send("/.well-known/oauth-protected-resource/mcp");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ resource, authorization_servers: [origin] });
  });

  it("serves authorization server metadata with dynamic client registration and PKCE", async () => {
    const { send } = setup();
    const response = await send("/.well-known/oauth-authorization-server");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      issuer: origin,
      authorization_endpoint: `${origin}/authorize`,
      token_endpoint: `${origin}/token`,
      registration_endpoint: `${origin}/register`,
      code_challenge_methods_supported: ["S256"],
    });
  });

  it("registers a client dynamically", async () => {
    const { send } = setup();
    expect(await register(send, "Claude")).toMatch(/.+/);
  });
});

describe("unauthenticated requests", () => {
  it.each(["/mcp", "/mcp/rpc"])(
    "rejects %s with a challenge that points at the metadata",
    async (path) => {
      const { send } = setup();
      const response = await send(path, { method: "POST", body: "{}" });
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain(
        `resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
      );
    },
  );

  it("rejects a forged actor header without a token", async () => {
    const { send } = setup();
    const response = await send("/mcp", {
      method: "POST",
      headers: { [ActorHeader]: JSON.stringify({ userId: "user-1", client: null }) },
      body: "{}",
    });
    expect(response.status).toBe(401);
  });
});

describe("sign-in", () => {
  it("creates a user on the first sign-in and passes the actor to the Api", async () => {
    const { send } = setup();
    const { clientId, accessToken } = await signIn(send, "Claude Code", "1001");
    const response = await callMcp(send, accessToken);
    expect(await response.json()).toEqual({
      path: "/mcp",
      actor: { userId: "user-1", client: { id: clientId, name: "Claude Code" } },
    });
  });

  it("attributes each agent client of one user to its own client", async () => {
    const { send } = setup();
    const claude = await signIn(send, "Claude Code", "1001");
    const opencode = await signIn(send, "OpenCode", "1001");
    const fromClaude = decodeActorEcho(await (await callMcp(send, claude.accessToken)).json());
    const fromOpenCode = decodeActorEcho(await (await callMcp(send, opencode.accessToken)).json());
    expect(fromClaude.actor).toEqual({
      userId: "user-1",
      client: { id: claude.clientId, name: "Claude Code" },
    });
    expect(fromOpenCode.actor).toEqual({
      userId: "user-1",
      client: { id: opencode.clientId, name: "OpenCode" },
    });
  });

  it("gives another account its own user (open signup)", async () => {
    const { send } = setup();
    await signIn(send, "Claude Code", "1001");
    const other = await signIn(send, "Claude Code", "2002");
    const response = decodeUserEcho(await (await callMcp(send, other.accessToken)).json());
    expect(response.actor.userId).toBe("user-2");
  });

  it("overwrites an actor header the client sent", async () => {
    const { send } = setup();
    const { accessToken } = await signIn(send, "Claude Code", "1001");
    const forged = JSON.stringify({ userId: "user-2", client: null });
    const response = decodeUserEcho(
      await (await callMcp(send, accessToken, { [ActorHeader]: forged })).json(),
    );
    expect(response.actor.userId).toBe("user-1");
  });

  it("reaches the CLI's /mcp/rpc with the same token", async () => {
    const { send } = setup();
    const { accessToken } = await signIn(send, "noteit CLI", "1001");
    const response = await send("/mcp/rpc", {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(decodePathEcho(await response.json()).path).toBe("/mcp/rpc");
  });

  it("turns a login provider's refusal into access_denied for the client", async () => {
    const { send } = setup();
    const clientId = await register(send, "Claude");
    const { visit, handle } = await startAuthorization(send, clientId);
    const toProvider = await visit("/authorize", {
      method: "POST",
      body: new URLSearchParams({ handle, provider: "fake" }),
    });
    const state = new URL(toProvider.headers.get("location")!).searchParams.get("state")!;
    const back = await visit(`/callback?${new URLSearchParams({ code: "refused", state })}`);
    expect(back.status).toBe(302);
    expect(new URL(back.headers.get("location")!).searchParams.get("error")).toBe("access_denied");
  });

  it("sends the user back to the client with access_denied when they deny", async () => {
    const { send } = setup();
    const clientId = await register(send, "Claude");
    const { visit, handle } = await startAuthorization(send, clientId);
    const denied = await visit("/authorize", {
      method: "POST",
      body: new URLSearchParams({ handle, provider: "" }),
    });
    expect(denied.status).toBe(302);
    const location = new URL(denied.headers.get("location")!);
    expect(location.searchParams.get("error")).toBe("access_denied");
  });

  it("rejects a consent form posted from another browser", async () => {
    const { send } = setup();
    const clientId = await register(send, "Claude");
    const { handle } = await startAuthorization(send, clientId);
    const elsewhere = browser(send);
    const response = await elsewhere("/authorize", {
      method: "POST",
      body: new URLSearchParams({ handle, provider: "fake" }),
    });
    expect(response.status).toBe(400);
  });
});

describe("rate limits", () => {
  it("answers 429 to sign-in and registration requests over the limit", async () => {
    const { send } = setup({ rateLimit: async () => false });
    for (const path of ["/register", "/authorize", "/callback", "/token"]) {
      expect((await send(path, { method: "POST" })).status).toBe(429);
    }
    expect((await send("/.well-known/oauth-authorization-server")).status).toBe(200);
  });
});
