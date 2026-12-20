import * as Schema from "effect/Schema";

export const SessionReference = Schema.Struct({
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
}).annotate({
  description: "Optional. The agent harness and session making this write, for the activity log.",
});
export type SessionReference = typeof SessionReference.Type;
