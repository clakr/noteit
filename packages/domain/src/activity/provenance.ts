import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { CurrentActor } from "../current-actor.context.ts";
import { Citation, RecordedCitation } from "../source/citation.ts";
import { CitedSource } from "../source/cited-source.context.ts";
import { NoSuchSource } from "../source/no-such-source.rejection.ts";
import { ReadEndsBeforeItStarts } from "../source/read-ends-before-it-starts.rejection.ts";
import { hasReads } from "../source/source-kind.ts";
import { SourceKindHasNoMessages } from "../source/source-kind-has-no-messages.rejection.ts";
import { HarnessSession } from "./harness-session.context.ts";
import { SessionReference } from "./session-reference.ts";

const reason = Schema.optionalKey(
  Schema.NonEmptyString.annotate({
    description: "Why this write is made.",
  }),
);
const session = Schema.optionalKey(
  SessionReference.annotate({
    description:
      "Who makes this write. Filled from a cited session or agent source; yours replaces it whole.",
  }),
);

export const Provenance = {
  reason,
  source: Citation,
  session,
};

export const OptionalProvenance = {
  reason,
  source: Schema.optionalKey(Citation),
  session,
};

export const RecordedProvenance = {
  reason,
  source: Schema.optionalKey(RecordedCitation),
  session: Schema.optionalKey(SessionReference),
};

export const CitationRejections = [
  NoSuchSource,
  SourceKindHasNoMessages,
  ReadEndsBeforeItStarts,
] as const;

export interface ProvenanceOf<C extends RecordedCitation> {
  readonly reason?: string;
  readonly source?: C;
  readonly session?: SessionReference;
}
export type Provenance = ProvenanceOf<RecordedCitation>;

export const provenanceOf = <C extends RecordedCitation>(
  write: ProvenanceOf<C>,
): ProvenanceOf<C> => ({
  ...(write.reason === undefined ? {} : { reason: write.reason }),
  ...(write.source === undefined ? {} : { source: write.source }),
  ...(write.session === undefined ? {} : { session: write.session }),
});

export const checkCitation = Effect.fnUntraced(function* (citation: Citation | undefined) {
  if (citation === undefined) return;
  const cited = yield* CitedSource;
  if (cited === null || cited.sourceId !== citation.sourceId)
    return yield* new NoSuchSource({ sourceId: citation.sourceId });
  const { from, to } = citation;
  if (from === undefined || to === undefined) return;
  if (!hasReads(cited.kind))
    return yield* new SourceKindHasNoMessages({ sourceId: cited.sourceId, kind: cited.kind });
  if (DateTime.isGreaterThan(from, to)) return yield* new ReadEndsBeforeItStarts({ from, to });
});

const citedSession = Effect.fnUntraced(function* (citation: RecordedCitation | undefined) {
  const cited = Option.getOrNull(yield* Effect.serviceOption(CitedSource));
  if (cited === null || citation === undefined || !("sourceId" in citation)) return Option.none();
  if (cited.sourceId !== citation.sourceId) return Option.none();
  const { kind } = cited;
  return kind._tag === "session" || kind._tag === "agent"
    ? Option.some({ harness: kind.harness, sessionId: kind.sessionId })
    : Option.none();
});

export const withHarnessSession = Effect.fnUntraced(function* <C extends RecordedCitation>(
  write: ProvenanceOf<C>,
) {
  if (write.session !== undefined) return write;
  const harness = yield* Effect.serviceOption(HarnessSession);
  const session = Option.isSome(harness) ? harness : yield* citedSession(write.source);
  return Option.match(session, {
    onNone: () => write,
    onSome: (session): ProvenanceOf<C> => ({ ...write, session }),
  });
});

export const attribution = Effect.fnUntraced(function* (write: ProvenanceOf<Citation>) {
  yield* checkCitation(write.source);
  return { actor: yield* CurrentActor, ...provenanceOf(yield* withHarnessSession(write)) };
});
