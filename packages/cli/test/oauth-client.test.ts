import { describe, expect, it } from "@effect/vitest";
import { ActorHeader } from "@noteit/server/actor-header";
import { type LoginProvider, LoginProviderId } from "@noteit/server/auth/login-provider";
import { makeNoteitOAuth } from "@noteit/server/auth/noteit-oauth";
import { UserId } from "@noteit/domain/user/user.id";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { MemoryKV } from "../../server/test/memory-kv.ts";
import { type Http, login, type Loopback, refresh } from "../src/oauth-client.ts";

const origin = "http://localhost:8787";
const redirectUri = "http://127.0.0.1:53682/callback";

const FakeProvider: LoginProvider = {
  id: LoginProviderId.make("fake"),
  name: "Fake",
  authorizeUrl: ({ state, redirectUri }) =>
    `https://login.example/authorize?state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
  identify: async ({ code }) => ({
    _tag: "SignedIn",
    id: code,
    profile: { name: code, handle: code, email: null, avatarUrl: null },
  }),
};

const decodeActorEcho = Schema.decodeUnknownSync(Schema.Struct({ actor: Schema.Unknown }));

const server = () => {
  const env = { OAUTH_KV: MemoryKV() };
  const oauth = makeNoteitOAuth({
    loginProviders: [FakeProvider],
    signIn: async () => UserId.make("user-1"),
    api: async (request) =>
      Response.json({ actor: JSON.parse(request.headers.get(ActorHeader) ?? "null") }),
    rateLimit: async () => true,
    attachment: async () => new Response(null, { status: 404 }),
  });
  const http: Http = (request) => oauth.fetch(request, env);
  return http;
};

const userSignsIn = (http: Http, account: string) => {
  let landed: (params: URLSearchParams) => void = () => {};
  const callback = new Promise<URLSearchParams>((resolve) => (landed = resolve));
  const loopback: Loopback = { redirectUri, callback: Effect.promise(() => callback) };
  const openBrowser = (url: string) =>
    Effect.promise(async () => {
      const cookies: Array<string> = [];
      const visit = async (target: string, init: RequestInit = {}) => {
        const response = await http(
          new Request(new URL(target, origin), {
            ...init,
            headers: { cookie: cookies.join("; ") },
            redirect: "manual",
          }),
        );
        for (const cookie of response.headers.getSetCookie()) cookies.push(cookie.split(";")[0]!);
        return response;
      };
      const page = await (await visit(url)).text();
      const handle = /name="handle" value="([^"]+)"/.exec(page)?.[1] ?? "";
      const toProvider = await visit("/authorize", {
        method: "POST",
        body: new URLSearchParams({ handle, provider: "fake" }),
      });
      const state = new URL(toProvider.headers.get("location")!).searchParams.get("state")!;
      const back = await visit(`/callback?${new URLSearchParams({ code: account, state })}`);
      landed(new URL(back.headers.get("location")!).searchParams);
    });
  return { loopback, openBrowser };
};

const now = Effect.succeed(1_000);

describe("noteit login", () => {
  it.effect("signs the CLI in as its own OAuth client, with no personal token", () =>
    Effect.gen(function* () {
      const http = server();
      const credentials = yield* login({
        url: `${origin}/anything`,
        http,
        now,
        ...userSignsIn(http, "1001"),
      });
      expect(credentials).toMatchObject({ url: origin, expiresAt: 1_000 + 3_600_000 });
      const response = yield* Effect.promise(() =>
        http(
          new Request(`${origin}/mcp/rpc`, {
            method: "POST",
            headers: { authorization: `Bearer ${credentials.accessToken}` },
          }),
        ),
      );
      const { actor } = decodeActorEcho(yield* Effect.promise(() => response.json()));
      expect(actor).toEqual({
        userId: "user-1",
        client: { id: credentials.clientId, name: "noteit CLI" },
      });
    }),
  );

  it.effect("refreshes the access token with the refresh token", () =>
    Effect.gen(function* () {
      const http = server();
      const first = yield* login({ url: origin, http, now, ...userSignsIn(http, "1001") });
      const second = yield* refresh({ credentials: first, http, now: Effect.succeed(5_000) });
      expect(second.accessToken).not.toBe(first.accessToken);
      expect(second.clientId).toBe(first.clientId);
      const response = yield* Effect.promise(() =>
        http(
          new Request(`${origin}/mcp/rpc`, {
            method: "POST",
            headers: { authorization: `Bearer ${second.accessToken}` },
          }),
        ),
      );
      expect(response.status).toBe(200);
    }),
  );

  it.effect("fails when the browser comes back with another state", () =>
    Effect.gen(function* () {
      const http = server();
      const loopback: Loopback = {
        redirectUri,
        callback: Effect.succeed(new URLSearchParams({ code: "stolen", state: "not-ours" })),
      };
      const failure = yield* login({
        url: origin,
        http,
        now,
        loopback,
        openBrowser: () => Effect.void,
      }).pipe(Effect.flip);
      expect(failure.message).toContain("wrong state");
    }),
  );
});
