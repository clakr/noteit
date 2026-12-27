import { describe, expect, it } from "vitest";
import * as Domain from "@alchemy.run/domain";
import { AgentApi } from "@noteit/domain/agent-api.api";
import type { Actor } from "@noteit/domain/current-actor.context";
import { AttachmentId } from "@noteit/domain/note/attachment.id";
import { attachmentPath } from "@noteit/domain/note/attachment-path";
import { attachmentKey, memoryUploadStorage, pendingKey } from "@noteit/domain/note/upload-storage";
import { TaskId } from "@noteit/domain/task/task.id";
import { RuntimeContext } from "alchemy/RuntimeContext";
import type { Profile } from "@noteit/domain/user/profile";
import { UserId } from "@noteit/domain/user/user.id";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import * as Schema from "effect/Schema";
import { ActorHeader } from "../src/actor-header.ts";
import { type LoginProvider, LoginProviderId } from "../src/auth/login-provider.ts";
import { makeNoteitOAuth } from "../src/auth/noteit-oauth.ts";
import { memoryAttachmentBodies, serveAttachment } from "../src/attachment-route.ts";
import { MemoryKV } from "./memory-kv.ts";
import { World, worldWith } from "./noteit-in-memory.ts";
import {
  brandReference,
  elsewhereAttachment,
  elsewhereReference,
  goneAttachment,
  guideAttachment,
  homepage,
  madeUpAttachment,
  madeUpTask,
  note1,
  project2,
  quoteAttachment,
  sessionSource,
  shop,
  shotAttachment,
  task1,
  website,
  withdrawnAttachment,
  withdrawnReference,
} from "./fixtures.ts";

const origin = "http://localhost:8787";
const resource = `${origin}/mcp`;
const redirectUri = "http://127.0.0.1:53682/callback";

const profileOf = (code: string): Profile => ({
  name: `Account ${code}`,
  handle: `account-${code}`,
  email: `account-${code}@example.com`,
  avatarUrl: `https://avatars.example/${code}.png`,
});

const FakeProvider: LoginProvider = {
  id: LoginProviderId.make("fake"),
  name: "Fake",
  authorizeUrl: ({ state, redirectUri }) =>
    `https://login.example/authorize?state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
  identify: async ({ code }) =>
    code === "refused"
      ? { _tag: "LoginFailed", reason: "refused" }
      : { _tag: "SignedIn", id: code, profile: profileOf(code) },
};

const echoApi = async (request: Request) =>
  Response.json({
    path: new URL(request.url).pathname,
    actor: JSON.parse(request.headers.get(ActorHeader) ?? "null"),
  });

const setup = (
  options: {
    readonly rateLimit?: (key: string) => Promise<boolean>;
    readonly api?: (request: Request) => Promise<Response>;
    readonly attachment?: (actor: Actor, request: Request) => Promise<Response>;
  } = {},
) => {
  const users = new Map<string, UserId>();
  const profiles = new Map<string, Profile>();
  const env = { OAUTH_KV: MemoryKV() };
  const clock = { now: Date.parse("2026-12-01T00:00:00Z") };
  const oauth = makeNoteitOAuth({
    loginProviders: [FakeProvider],
    signIn: async (loginIdentity, profile) => {
      profiles.set(loginIdentity, profile);
      const existing = users.get(loginIdentity);
      if (existing !== undefined) return existing;
      const userId = UserId.make(`user-${users.size + 1}`);
      users.set(loginIdentity, userId);
      return userId;
    },
    api: options.api ?? echoApi,
    rateLimit: options.rateLimit ?? (async () => true),
    attachment: options.attachment ?? (async () => new Response(null, { status: 404 })),
    now: () => clock.now,
  });
  const send = (path: string, init?: RequestInit) =>
    oauth.fetch(new Request(new URL(path, origin), init), env);
  return { send, users, profiles, clock };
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
      if (/;\s*max-age=0(;|$)/i.test(cookie)) cookies.delete(pair.slice(0, at));
      else cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  };
};

type Visit = ReturnType<typeof browser>;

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

  it("copies the login provider's profile on every agent sign-in", async () => {
    const { send, profiles } = setup();
    await signIn(send, "Claude Code", "1001");
    expect(profiles.get("fake:1001")).toEqual(profileOf("1001"));
    profiles.clear();
    await signIn(send, "OpenCode", "1001");
    expect(profiles.get("fake:1001")).toEqual(profileOf("1001"));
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

const browserSignIn = async (visit: Visit, account: string, returnTo = "/") => {
  const start = await visit(
    `/browser-sign-in?${new URLSearchParams({ provider: "fake", returnTo })}`,
  );
  expect(start.status).toBe(302);
  const providerUrl = new URL(start.headers.get("location")!);
  expect(providerUrl.origin).toBe("https://login.example");
  expect(providerUrl.searchParams.get("redirect_uri")).toBe(`${origin}/callback`);
  const state = providerUrl.searchParams.get("state")!;
  return visit(`/callback?${new URLSearchParams({ code: account, state })}`);
};

const browserSignInCookie = (response: Response) =>
  response.headers.getSetCookie().find((cookie) => cookie.includes("browser-sign-in="));

const callRpc = (visit: Visit, headers: Record<string, string> = {}) =>
  visit("/mcp/rpc", { method: "POST", headers, body: "{}" });

const WebApp = { id: "noteit-web", name: "noteit web app" };

describe("browser sign-in", () => {
  it("sets an HttpOnly, Secure, SameSite=Strict cookie for 30 days and returns to the page", async () => {
    const { send } = setup();
    const back = await browserSignIn(browser(send), "1001", "/projects/p-1");
    expect(back.status).toBe(302);
    expect(back.headers.get("location")).toBe("/projects/p-1");
    const cookie = browserSignInCookie(back) ?? "";
    expect(cookie).toMatch(/;\s*HttpOnly(;|$)/i);
    expect(cookie).toMatch(/;\s*Secure(;|$)/i);
    expect(cookie).toMatch(/;\s*SameSite=Strict(;|$)/i);
    expect(cookie).toMatch(/;\s*Path=\/(;|$)/i);
    expect(cookie).toMatch(/;\s*Max-Age=2592000(;|$)/i);
  });

  it("returns to the start page rather than another site", async () => {
    const { send } = setup();
    const back = await browserSignIn(browser(send), "1001", "//evil.example/");
    expect(back.headers.get("location")).toBe("/");
  });

  it("reaches /mcp/rpc as the signed-in user, named as the web app", async () => {
    const { send } = setup();
    const visit = browser(send);
    await browserSignIn(visit, "1001");
    const response = await callRpc(visit);
    expect(await response.json()).toEqual({
      path: "/mcp/rpc",
      actor: { userId: "user-1", client: WebApp },
    });
  });

  it("creates a user on the first sign-in and gives another account its own", async () => {
    const { send, users } = setup();
    const first = browser(send);
    const second = browser(send);
    await browserSignIn(first, "1001");
    await browserSignIn(second, "2002");
    expect(users.size).toBe(2);
    expect(decodeUserEcho(await (await callRpc(first)).json()).actor.userId).toBe("user-1");
    expect(decodeUserEcho(await (await callRpc(second)).json()).actor.userId).toBe("user-2");
  });

  it("copies the login provider's profile on every browser sign-in", async () => {
    const { send, profiles } = setup();
    await browserSignIn(browser(send), "1001");
    expect(profiles.get("fake:1001")).toEqual(profileOf("1001"));
    profiles.clear();
    await browserSignIn(browser(send), "1001");
    expect(profiles.get("fake:1001")).toEqual(profileOf("1001"));
  });

  it("signs in as the same user an agent signed in as", async () => {
    const { send } = setup();
    await signIn(send, "Claude Code", "1001");
    const visit = browser(send);
    await browserSignIn(visit, "1001");
    expect(decodeUserEcho(await (await callRpc(visit)).json()).actor.userId).toBe("user-1");
  });

  it("overwrites an actor header the browser sent", async () => {
    const { send } = setup();
    const visit = browser(send);
    await browserSignIn(visit, "1001");
    const forged = JSON.stringify({ userId: "user-2", client: null });
    const response = decodeUserEcho(await (await callRpc(visit, { [ActorHeader]: forged })).json());
    expect(response.actor.userId).toBe("user-1");
  });

  it("refuses /mcp/rpc without a browser sign-in, as it refuses a call without a token", async () => {
    const { send } = setup();
    const response = await callRpc(browser(send));
    expect(response.status).toBe(401);
  });

  it("refuses an unknown browser sign-in", async () => {
    const { send } = setup();
    const response = await send("/mcp/rpc", {
      method: "POST",
      headers: { cookie: "__Host-noteit-browser-sign-in=made-up" },
      body: "{}",
    });
    expect(response.status).toBe(401);
  });

  it("refuses a browser sign-in after 30 days, however much it was used", async () => {
    const { send, clock } = setup();
    const visit = browser(send);
    await browserSignIn(visit, "1001");
    clock.now += 29 * 24 * 60 * 60 * 1000;
    expect((await callRpc(visit)).status).toBe(200);
    clock.now += 24 * 60 * 60 * 1000;
    expect((await callRpc(visit)).status).toBe(401);
  });

  it("stops working at once after sign-out, and clears the cookie", async () => {
    const { send } = setup();
    const visit = browser(send);
    const back = await browserSignIn(visit, "1001");
    const cookie = (browserSignInCookie(back) ?? "").split(";")[0] ?? "";
    const out = await visit("/browser-sign-out", { method: "POST", headers: { origin } });
    expect(out.status).toBe(302);
    expect(out.headers.get("location")).toBe("/sign-in");
    expect(browserSignInCookie(out)).toMatch(/;\s*Max-Age=0(;|$)/i);
    const replayed = await send("/mcp/rpc", { method: "POST", headers: { cookie }, body: "{}" });
    expect(replayed.status).toBe(401);
  });

  it("ignores a sign-out posted from another site", async () => {
    const { send } = setup();
    const visit = browser(send);
    await browserSignIn(visit, "1001");
    const out = await visit("/browser-sign-out", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(out.status).toBe(403);
    expect((await callRpc(visit)).status).toBe(200);
  });

  it("refuses a callback that didn't start in this browser", async () => {
    const { send } = setup();
    const start = await browser(send)(`/browser-sign-in?provider=fake`);
    const state = new URL(start.headers.get("location")!).searchParams.get("state")!;
    const elsewhere = await browser(send)(
      `/callback?${new URLSearchParams({ code: "1001", state })}`,
    );
    expect(elsewhere.status).toBe(400);
    expect(browserSignInCookie(elsewhere)).toBeUndefined();
  });

  it("sends a refused login back to the sign-in page", async () => {
    const { send } = setup();
    const back = await browserSignIn(browser(send), "refused", "/projects/p-1");
    expect(back.status).toBe(302);
    const location = new URL(back.headers.get("location")!, origin);
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("returnTo")).toBe("/projects/p-1");
    expect(location.searchParams.has("failed")).toBe(true);
    expect(browserSignInCookie(back)).toBeUndefined();
  });

  it("rejects an unknown login provider", async () => {
    const { send } = setup();
    expect((await send("/browser-sign-in?provider=nope")).status).toBe(400);
  });

  it("is rate limited like agent sign-in", async () => {
    const { send } = setup({ rateLimit: async () => false });
    expect((await send("/browser-sign-in?provider=fake")).status).toBe(429);
  });
});

const realApiOn =
  (runtime: ManagedRuntime.ManagedRuntime<Layer.Success<typeof World>, never>) =>
  (request: Request) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { fetch } = yield* AgentApi;
        const response = yield* fetch.pipe(
          Effect.provideService(
            HttpServerRequest.HttpServerRequest,
            HttpServerRequest.fromWeb(request),
          ),
        );
        return HttpServerResponse.toWeb(response);
      }).pipe(Effect.scoped),
    );

const asBrowser = (visit: Visit) =>
  Domain.protocolHttp(`${origin}/mcp/rpc`).pipe(
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(
      Layer.succeed(FetchHttpClient.Fetch, async (input, init) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        return visit(`${url.pathname}${url.search}`, {
          method: request.method,
          headers: request.headers,
          body: await request.text(),
        });
      }),
    ),
  );

describe("browser sign-in against the real Api", () => {
  const realApi = realApiOn(ManagedRuntime.make(World));

  it("answers WhoAmI as the web app", async () => {
    const { send } = setup({ api: realApi });
    const visit = browser(send);
    await browserSignIn(visit, "1001");
    const actor = await Effect.runPromise(
      Effect.gen(function* () {
        const noteit = yield* AgentApi.client;
        return yield* noteit.WhoAmI({});
      }).pipe(Effect.scoped, Effect.provide(asBrowser(visit))),
    );
    expect(actor).toEqual({ userId: "user-1", client: WebApp });
  });

  it("answers another user's project as one that doesn't exist", async () => {
    const { send } = setup({ api: realApi });
    const owner = browser(send);
    const other = browser(send);
    await browserSignIn(owner, "1001");
    await browserSignIn(other, "2002");
    const spaceId = UserId.make("user-1");
    const projectId = website;
    const sourceId = sessionSource;
    await Effect.runPromise(
      Effect.gen(function* () {
        const noteit = yield* AgentApi.client;
        yield* noteit.CreateSource({
          spaceId,
          sourceId,
          name: "This session",
          kind: { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
        });
        yield* noteit.CreateProject({
          spaceId,
          projectId,
          name: "Website",
          source: { sourceId },
        });
      }).pipe(Effect.scoped, Effect.provide(asBrowser(owner))),
    );
    const refused = await Effect.runPromise(
      Effect.gen(function* () {
        const noteit = yield* AgentApi.client;
        return yield* noteit.ProjectOutline({ projectId }).pipe(Effect.flip);
      }).pipe(Effect.scoped, Effect.provide(asBrowser(other))),
    );
    expect(refused).toMatchObject({ _tag: "NoSuchProject", projectId });
  });
});

describe("attachments", () => {
  const spaceId = UserId.make("user-1");
  const otherSpace = UserId.make("user-2");
  const projectId = website;
  const taskId = homepage;
  const sourceId = sessionSource;
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF\n");
  const files = [
    { attachmentId: shotAttachment, fileName: "home (v2).png", bytes: png },
    { attachmentId: quoteAttachment, fileName: "quote.pdf", bytes: pdf },
    { attachmentId: goneAttachment, fileName: "old.png", bytes: png },
  ] as const;
  const [shot, quote, gone] = files;
  const referenceFiles = [
    { attachmentId: guideAttachment, fileName: "brand guide.pdf", bytes: pdf },
    { attachmentId: withdrawnAttachment, fileName: "old guide.pdf", bytes: pdf },
    { attachmentId: elsewhereAttachment, fileName: "shop quote.pdf", bytes: pdf },
  ] as const;
  const [guide, withdrawn, elsewhere] = referenceFiles;
  const othersShot = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);
  const contentTypeOf = (fileName: string) =>
    fileName.endsWith(".pdf") ? "application/pdf" : "image/png";

  const runtime = ManagedRuntime.make(
    worldWith(
      memoryUploadStorage(
        Object.fromEntries([
          ...[...files, guide, withdrawn].map(({ attachmentId, fileName, bytes }) => [
            pendingKey(spaceId, projectId, attachmentId),
            { size: bytes.length, contentType: contentTypeOf(fileName) },
          ]),
          [
            pendingKey(spaceId, shop, elsewhere.attachmentId),
            { size: elsewhere.bytes.length, contentType: "application/pdf" },
          ],
          [
            pendingKey(otherSpace, projectId, shot.attachmentId),
            { size: othersShot.length, contentType: "image/png" },
          ],
        ]),
      ),
    ),
  );
  const bodies = memoryAttachmentBodies(
    new Map([
      ...[...files, ...referenceFiles].map(
        ({ attachmentId, bytes }) =>
          [attachmentKey(spaceId, projectId, attachmentId), bytes] as const,
      ),
      [attachmentKey(spaceId, shop, elsewhere.attachmentId), elsewhere.bytes],
      [attachmentKey(otherSpace, projectId, shot.attachmentId), othersShot],
      [attachmentKey(spaceId, project2, shot.attachmentId), othersShot],
    ]),
  );
  const inWorker = Effect.provideService(RuntimeContext, {
    Type: "test",
    id: "test",
    env: {},
    get: () => Effect.undefined,
    set: (id) => Effect.succeed(id),
  });
  const attachment = (actor: Actor, request: Request) =>
    runtime.runPromise(
      serveAttachment(actor, new URL(request.url).pathname).pipe(
        Effect.scoped,
        Effect.provide(bodies),
        inWorker,
      ),
    );

  const signedIn = async () => {
    const { send } = setup({ api: realApiOn(runtime), attachment });
    const owner = browser(send);
    const other = browser(send);
    await browserSignIn(owner, "1001");
    await browserSignIn(other, "2002");
    return { send, owner, other };
  };

  let seeded: Promise<Awaited<ReturnType<typeof signedIn>>> | undefined;
  const seed = () => {
    seeded ??= signedIn().then(async (browsers) => {
      const source = { sourceId };
      await Effect.runPromise(
        Effect.gen(function* () {
          const noteit = yield* AgentApi.client;
          yield* noteit.CreateSource({
            spaceId,
            sourceId,
            name: "This session",
            kind: { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
          });
          yield* noteit.CreateProject({ spaceId, projectId, name: "Website", source });
          yield* noteit.CreateTask({ spaceId, projectId, taskId, title: "Homepage", source });
          yield* noteit.AddNote({
            spaceId,
            projectId,
            taskId,
            noteId: note1,
            body: "Screenshots and the quote",
            attachments: files.map(({ attachmentId, fileName }) => ({ attachmentId, fileName })),
            source,
          });
          yield* noteit.DeleteAttachment({
            spaceId,
            projectId,
            taskId,
            noteId: note1,
            attachmentId: gone.attachmentId,
            source,
          });
        }).pipe(Effect.scoped, Effect.provide(asBrowser(browsers.owner))),
      );
      return browsers;
    });
    return seeded;
  };

  let referencesSeeded: Promise<Awaited<ReturnType<typeof signedIn>>> | undefined;
  const seedReferences = () => {
    referencesSeeded ??= seed().then(async (browsers) => {
      const source = { sourceId };
      const fileOf = ({ attachmentId, fileName }: (typeof referenceFiles)[number]) => ({
        attachmentId,
        fileName,
      });
      await Effect.runPromise(
        Effect.gen(function* () {
          const noteit = yield* AgentApi.client;
          const onTask = { spaceId, projectId, taskId, source };
          yield* noteit.AddReference({
            ...onTask,
            referenceId: brandReference,
            title: "Brand guide",
            files: [fileOf(guide)],
          });
          yield* noteit.AddReference({
            ...onTask,
            referenceId: withdrawnReference,
            title: "Old brand guide",
            files: [fileOf(withdrawn)],
          });
          yield* noteit.RemoveReference({ ...onTask, referenceId: withdrawnReference });
          yield* noteit.CreateProject({ spaceId, projectId: shop, name: "Shop", source });
          yield* noteit.CreateTask({
            spaceId,
            projectId: shop,
            taskId: task1,
            title: "Price list",
            source,
          });
          yield* noteit.AddReference({
            spaceId,
            projectId: shop,
            taskId: task1,
            referenceId: elsewhereReference,
            title: "Supplier quote",
            files: [fileOf(elsewhere)],
            source,
          });
        }).pipe(Effect.scoped, Effect.provide(asBrowser(browsers.owner))),
      );
      return browsers;
    });
    return referencesSeeded;
  };

  const pathOf = (attachmentId: AttachmentId, at: { readonly taskId?: TaskId } = {}) =>
    attachmentPath({ spaceId, projectId, taskId: at.taskId ?? taskId, attachmentId });

  it("streams an image to its owner with its stored content type", async () => {
    const { owner } = await seed();
    const response = await owner(pathOf(shot.attachmentId));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toBe(
      "inline; filename*=UTF-8''home%20%28v2%29.png",
    );
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
  });

  it("streams a PDF to its owner", async () => {
    const { owner } = await seed();
    const response = await owner(pathOf(quote.attachmentId));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(await response.text()).toBe("%PDF-1.7\n%%EOF\n");
  });

  it("gives a signed-out browser nothing", async () => {
    const { send } = await seed();
    const response = await send(pathOf(shot.attachmentId));
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("Unauthorized");
  });

  it("gives a bearer token nothing, since only the browser sign-in reaches files", async () => {
    const { send } = await seed();
    const response = await send(pathOf(shot.attachmentId), {
      headers: { authorization: "Bearer made-up" },
    });
    expect(response.status).toBe(401);
  });

  it("gives another user nothing from the owner's space", async () => {
    const { other } = await seed();
    const response = await other(pathOf(shot.attachmentId));
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });

  it("gives nothing from another space's path to a user who attached the same ids", async () => {
    const { other } = await seed();
    const source = { sourceId };
    await Effect.runPromise(
      Effect.gen(function* () {
        const noteit = yield* AgentApi.client;
        const at = { spaceId: otherSpace, projectId };
        yield* noteit.CreateSource({
          spaceId: otherSpace,
          sourceId,
          name: "This session",
          kind: { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
        });
        yield* noteit.CreateProject({ ...at, name: "Website", source });
        yield* noteit.CreateTask({ ...at, taskId, title: "Homepage", source });
        yield* noteit.AddNote({
          ...at,
          taskId,
          noteId: note1,
          body: "My own screenshot",
          attachments: [{ attachmentId: shot.attachmentId, fileName: "mine.png" }],
          source,
        });
      }).pipe(Effect.scoped, Effect.provide(asBrowser(other))),
    );
    const own = await other(
      attachmentPath({ spaceId: otherSpace, projectId, taskId, attachmentId: shot.attachmentId }),
    );
    expect(new Uint8Array(await own.arrayBuffer())).toEqual(othersShot);
    const owners = await other(pathOf(shot.attachmentId));
    expect(owners.status).toBe(404);
  });

  it("gives nothing from a path naming another project of the task's space", async () => {
    const { owner } = await seed();
    await Effect.runPromise(
      Effect.gen(function* () {
        const noteit = yield* AgentApi.client;
        yield* noteit.CreateProject({
          spaceId,
          projectId: project2,
          name: "Shop",
          source: { sourceId },
        });
      }).pipe(Effect.scoped, Effect.provide(asBrowser(owner))),
    );
    const response = await owner(
      attachmentPath({ spaceId, projectId: project2, taskId, attachmentId: shot.attachmentId }),
    );
    expect(response.status).toBe(404);
  });

  it("gives nothing for a deleted attachment, even while its file is still stored", async () => {
    const { owner } = await seed();
    const response = await owner(pathOf(gone.attachmentId));
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });

  it("gives nothing for an unknown attachment, task or path", async () => {
    const { owner } = await seed();
    for (const path of [
      pathOf(madeUpAttachment),
      pathOf(shot.attachmentId, { taskId: madeUpTask }),
      `/attachments/${spaceId}/${projectId}/${shot.attachmentId}`,
      "/attachments/%E0%A4%A",
    ]) {
      const response = await owner(path);
      expect(response.status, path).toBe(404);
    }
  });

  it("streams a reference's file to its owner, like a note's", async () => {
    const { owner } = await seedReferences();
    const response = await owner(pathOf(guide.attachmentId));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe(
      "inline; filename*=UTF-8''brand%20guide.pdf",
    );
    expect(await response.text()).toBe("%PDF-1.7\n%%EOF\n");
  });

  it("gives nothing for a removed reference's file, even while it is still stored", async () => {
    const { owner } = await seedReferences();
    const response = await owner(pathOf(withdrawn.attachmentId));
    expect(response.status).toBe(404);
  });

  it("gives nothing for a reference's file from a path naming another project", async () => {
    const { owner } = await seedReferences();
    const own = await owner(
      attachmentPath({
        spaceId,
        projectId: shop,
        taskId: task1,
        attachmentId: elsewhere.attachmentId,
      }),
    );
    expect(own.status).toBe(200);
    const response = await owner(pathOf(elsewhere.attachmentId, { taskId: task1 }));
    expect(response.status).toBe(404);
  });
});
