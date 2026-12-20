import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { PersonId } from "../people/person.id.ts";
import { ProjectId } from "../project/project.id.ts";
import { UserId } from "../user/user.id.ts";
import { Source } from "./source.aggregate.ts";
import { SourceId, sourceIdOf, spaceOfSource } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";

export const SourceSummary = Schema.Struct({
  sourceId: SourceId,
  name: Schema.NonEmptyString,
  kind: SourceKind,
  projectIds: Schema.Array(ProjectId),
  personIds: Schema.Array(PersonId),
});
export type SourceSummary = typeof SourceSummary.Type;

const SourceListState = Schema.Struct({ sources: Schema.Array(SourceSummary) });
type SourceListState = typeof SourceListState.Type;

const withSource =
  (sourceId: SourceId, change: (source: SourceSummary) => SourceSummary) =>
  (list: SourceListState): SourceListState => ({
    sources: list.sources.map((source) => (source.sourceId === sourceId ? change(source) : source)),
  });

export class SourceList extends Domain.View("SourceList", {
  from: [Source],
  key: UserId,
  keyOf: { Source: ({ source }) => spaceOfSource(source.id) },
  state: SourceListState,
  initial: { sources: [] },
  evolve: {
    SourceCreated: (list, e, { source }) => ({
      sources: [
        ...list.sources,
        {
          sourceId: sourceIdOf(source.id),
          name: e.name,
          kind: e.kind,
          projectIds: e.projectIds,
          personIds: e.personIds,
        },
      ],
    }),
    SourceLinkedToProject: (list, e, { source }) =>
      withSource(sourceIdOf(source.id), (s) => ({
        ...s,
        projectIds: [...s.projectIds, e.projectId],
      }))(list),
    SourceUnlinkedFromProject: (list, e, { source }) =>
      withSource(sourceIdOf(source.id), (s) => ({
        ...s,
        projectIds: s.projectIds.filter((id) => id !== e.projectId),
      }))(list),
    SourceLinkedToPerson: (list, e, { source }) =>
      withSource(sourceIdOf(source.id), (s) => ({
        ...s,
        personIds: [...s.personIds, e.personId],
      }))(list),
    SourceUnlinkedFromPerson: (list, e, { source }) =>
      withSource(sourceIdOf(source.id), (s) => ({
        ...s,
        personIds: s.personIds.filter((id) => id !== e.personId),
      }))(list),
    SourceKindChanged: (list, e, { source }) =>
      withSource(sourceIdOf(source.id), (s) => ({ ...s, kind: e.kind }))(list),
  },
}) {}
