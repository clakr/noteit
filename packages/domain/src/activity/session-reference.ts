import * as Schema from "effect/Schema";

export const SessionReference = Schema.Struct({
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
  parentSessionId: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description: "Optional. For a subagent, the session id of the session that started it.",
    }),
  ),
}).annotate({
  description:
    "Optional. The agent harness and session making this write, for the activity log, as { harness, sessionId, parentSessionId? }. " +
    "The noteit CLI fills it from the harness when it can; send it to override that, or to give parentSessionId.",
});
export type SessionReference = typeof SessionReference.Type;
