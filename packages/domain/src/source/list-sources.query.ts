import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { SourceList, SourceSummary } from "./source-list.view.ts";
import { currentSpace } from "../current-actor.context.ts";

export class ListSources extends Domain.Query(
  "ListSources",
  {
    input: {},
    success: Schema.Struct({ sources: Schema.Array(SourceSummary) }),
    waitsFor: [SourceList],
    middleware: [Session],
  },
  {
    description: toolDescription(
      "List the sources in your space, oldest first, each { sourceId, name, kind, projectIds, personIds }. " +
        "Use it to reuse a source instead of creating it twice.",
      "sources",
      { spaceId: "<your userId>" },
    ),
  },
) {}

export const ListSourcesLive = ListSources.toLayer(
  Effect.gen(function* () {
    const lists = yield* SourceList;
    return Effect.fn(function* () {
      const spaceId = yield* currentSpace;
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      return { sources: Option.match(list, { onNone: () => [], onSome: (l) => l.sources }) };
    });
  }),
);
