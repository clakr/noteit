import { describe, expect, it } from "@effect/vitest";
import { SessionHeader } from "@noteit/domain/harness-session.middleware";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import { harnessSession, withHarnessSession } from "../src/harness-session.ts";

const headerIn = (env: Record<string, string>) =>
  harnessSession.pipe(
    Effect.map((session) => withHarnessSession(session)(HttpClientRequest.get("/mcp/rpc"))),
    Effect.map((request) => request.headers[SessionHeader]),
    Effect.provideService(ConfigProvider.ConfigProvider, ConfigProvider.fromUnknown(env)),
  );

describe("the harness session header", () => {
  it.effect("carries the OpenCode session", () =>
    Effect.gen(function* () {
      const header = yield* headerIn({ OPENCODE_SESSION_ID: "<session id>" });
      expect(JSON.parse(header ?? "")).toEqual({ harness: "opencode", sessionId: "<session id>" });
    }),
  );

  it.effect("is left out outside OpenCode", () =>
    Effect.gen(function* () {
      expect(yield* headerIn({})).toBeUndefined();
    }),
  );

  it.effect("is left out when the session id is empty", () =>
    Effect.gen(function* () {
      expect(yield* headerIn({ OPENCODE_SESSION_ID: "" })).toBeUndefined();
    }),
  );
});
