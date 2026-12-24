import * as Schema from "effect/Schema";

export const SessionReference = Schema.Struct({
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
  parentSessionId: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description: "For a subagent, the session that started it.",
    }),
  ),
});
export type SessionReference = typeof SessionReference.Type;
