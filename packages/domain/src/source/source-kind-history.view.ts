import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { type Provenance, provenanceOf, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { Source } from "./source.aggregate.ts";
import { SourceKey } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";

export const KindHistoryEntry = Schema.Struct({
  at: Schema.DateTimeUtc,
  commandId: Schema.String,
  kind: SourceKind,
  actor: Actor,
  ...RecordedProvenance,
});
export type KindHistoryEntry = typeof KindHistoryEntry.Type;

const KindHistory = Schema.Struct({ entries: Schema.Array(KindHistoryEntry) });
type KindHistory = typeof KindHistory.Type;

const appended = (
  history: KindHistory,
  event: { readonly kind: SourceKind; readonly actor: Actor } & Provenance,
  at: KindHistoryEntry["at"],
  commandId: string,
): KindHistory => ({
  entries: [
    ...history.entries,
    { at, commandId, kind: event.kind, actor: event.actor, ...provenanceOf(event) },
  ],
});

export class SourceKindHistory extends Domain.View("SourceKindHistory", {
  from: [Source],
  key: SourceKey,
  keyOf: { Source: ({ source }) => source.id },
  state: KindHistory,
  initial: { entries: [] },
  evolve: {
    SourceCreated: (history, e, { at, envelope }) => appended(history, e, at, envelope.commandId),
    SourceKindChanged: (history, e, { at, envelope }) =>
      appended(history, e, at, envelope.commandId),
  },
}) {}
