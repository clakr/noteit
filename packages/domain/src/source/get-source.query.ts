import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchSource } from "./no-such-source.rejection.ts";
import { Source } from "./source.aggregate.ts";
import { SourceId, sourceKey } from "./source.id.ts";
import { ShownCitation } from "./citation.ts";
import { showProvenance } from "./shown-citation.ts";
import { KindHistoryEntry, SourceKindHistory } from "./source-kind-history.view.ts";
import { SourceList, SourceSummary } from "./source-list.view.ts";
import { currentSpace } from "../current-actor.context.ts";

export class GetSource extends Domain.Query(
  "GetSource",
  {
    input: { sourceId: SourceId },
    success: Schema.Struct({
      ...SourceSummary.fields,
      kindHistory: Schema.Array(
        Schema.Struct({ ...KindHistoryEntry.fields, source: Schema.optionalKey(ShownCitation) }),
      ),
    }),
    waitsFor: [SourceKindHistory, SourceList],
    middleware: [Session],
    rejects: [NoSuchSource],
  },
  {
    description: toolDescription(
      "One source as { sourceId, name, kind, projectIds, personIds, kindHistory }. " +
        "kindHistory lists every kind it has had, oldest first, each { at, commandId, kind, actor, reason?, source?, session? }; the last is its kind now. source is the cited source with its name and kind now.",
      "sources",
      { sourceId: "<source id>" },
    ),
  },
) {}

export const GetSourceLive = GetSource.toLayer(
  Effect.gen(function* () {
    const sources = yield* Source;
    const histories = yield* SourceKindHistory;
    const lists = yield* SourceList;
    return Effect.fn(function* ({ sourceId }) {
      const spaceId = yield* currentSpace;
      const key = sourceKey(spaceId, sourceId);
      const source = yield* sources.get(key);
      if (source._tag !== "Active") return yield* new NoSuchSource({ sourceId });
      const history = yield* histories.get(key).pipe(Effect.orDie);
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      return {
        sourceId,
        name: source.name,
        kind: source.kind,
        projectIds: source.projectIds,
        personIds: source.personIds,
        kindHistory: Option.match(history, {
          onNone: () => [],
          onSome: (h) => h.entries.map(showProvenance(list)),
        }),
      };
    });
  }),
);
