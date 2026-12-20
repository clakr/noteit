import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentActor } from "../current-actor.context.ts";

export const SessionReference = Schema.Struct({
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
}).annotate({
  description: "Optional. The agent harness and session making this write, for the activity log.",
});
export type SessionReference = typeof SessionReference.Type;

export const Provenance = {
  reason: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description: "Optional. Why this write is made, when that isn't obvious from the change.",
    }),
  ),
  source: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description:
        "Optional. Where the instruction behind this write came from, such as a message from a person on a date.",
    }),
  ),
  session: Schema.optionalKey(SessionReference),
};

export interface Provenance {
  readonly reason?: string;
  readonly source?: string;
  readonly session?: SessionReference;
}

export const provenanceOf = (write: Provenance): Provenance => ({
  ...(write.reason === undefined ? {} : { reason: write.reason }),
  ...(write.source === undefined ? {} : { source: write.source }),
  ...(write.session === undefined ? {} : { session: write.session }),
});

export const attribution = Effect.fnUntraced(function* (write: Provenance) {
  return { actor: yield* CurrentActor, ...provenanceOf(write) };
});
