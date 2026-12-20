import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { UserId } from "../user/user.id.ts";
import { checkSourceAccess } from "./source-access.ts";
import { SourceList, SourceSummary } from "./source-list.view.ts";

export class ListSources extends Domain.Query(
  "ListSources",
  {
    input: { spaceId: UserId },
    success: Schema.Struct({ sources: Schema.Array(SourceSummary) }),
    waitsFor: [SourceList],
    middleware: [Session],
    rejects: [NoAccess],
  },
  {
    description: toolDescription(
      "List the sources in your space, oldest first, each { sourceId, name, kind, projectIds, personIds }. " +
        "Use it to reuse a source instead of creating it twice.",
      { spaceId: "<your userId>" },
    ),
  },
) {}

export const ListSourcesLive = ListSources.toLayer(
  Effect.gen(function* () {
    const lists = yield* SourceList;
    return Effect.fn(function* ({ spaceId }) {
      yield* checkSourceAccess(spaceId);
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      return { sources: Option.match(list, { onNone: () => [], onSome: (l) => l.sources }) };
    });
  }),
);
