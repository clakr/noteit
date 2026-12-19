import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentActor } from "../current-actor.context.ts";

/** The agent harness and session that made a write. */
export const SessionReference = Schema.Struct({
  harness: Schema.NonEmptyString,
  sessionId: Schema.NonEmptyString,
}).annotate({
  description: "Optional. The agent harness and session making this write, for the activity log.",
});
export type SessionReference = typeof SessionReference.Type;

/**
 * What an agent may say about any write, beside the write itself. Every
 * write command takes these fields, and the events and activity log entries
 * it leads to carry them.
 */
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

/** The provenance fields a write was sent with, leaving out the ones it wasn't. */
export const provenanceOf = (write: Provenance): Provenance => ({
  ...(write.reason === undefined ? {} : { reason: write.reason }),
  ...(write.source === undefined ? {} : { source: write.source }),
  ...(write.session === undefined ? {} : { session: write.session }),
});

/** Who made a write, and what they said about it: the fields every event records. */
export const attribution = Effect.fnUntraced(function* (write: Provenance) {
  return { actor: yield* CurrentActor, ...provenanceOf(write) };
});
