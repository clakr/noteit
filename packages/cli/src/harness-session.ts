import type { SessionReference } from "@noteit/domain/activity/session-reference";
import { encodeSessionHeader, SessionHeader } from "@noteit/domain/harness-session.middleware";
import * as Config from "effect/Config";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Option from "effect/Option";
import * as Str from "effect/String";

export const OpenCodeHarness = "opencode";

// OpenCode sets OPENCODE_SESSION_ID in the environment of the commands it runs.
export const harnessSession: Config.Config<Option.Option<SessionReference>> = Config.option(
  Config.String("OPENCODE_SESSION_ID"),
).pipe(
  Config.map((sessionId) =>
    sessionId.pipe(
      Option.filter(Str.isNonEmpty),
      Option.map((id) => ({ harness: OpenCodeHarness, sessionId: id })),
    ),
  ),
);

export const withHarnessSession =
  (session: Option.Option<SessionReference>) =>
  (request: HttpClientRequest.HttpClientRequest): HttpClientRequest.HttpClientRequest =>
    Option.match(session, {
      onNone: () => request,
      onSome: (s) => HttpClientRequest.setHeader(request, SessionHeader, encodeSessionHeader(s)),
    });
