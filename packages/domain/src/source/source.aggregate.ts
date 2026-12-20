import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { attribution, checkCitation } from "../activity/provenance.ts";
import type { Citation } from "./citation.ts";
import { knownPeople } from "../people/known-people.ts";
import { PersonId } from "../people/person.id.ts";
import { ProjectId } from "../project/project.id.ts";
import type { UserId } from "../user/user.id.ts";
import { ChangeSourceKind, SourceKindChanged } from "./change-source-kind.command.ts";
import { SourceCreated } from "./create-source.command.ts";
import { LinkSourceToPerson, SourceLinkedToPerson } from "./link-source-to-person.command.ts";
import { SourceLinkedToProject } from "./link-source-to-project.command.ts";
import { LogRead, ReadLogged, SourceKindHasNoReads } from "./log-read.command.ts";
import { ReadEndsBeforeItStarts } from "./read-ends-before-it-starts.rejection.ts";
import { NoSuchSource } from "./no-such-source.rejection.ts";
import { type SourceId, SourceKey, sourceKey } from "./source.id.ts";
import { checkSourceAccess } from "./source-access.ts";
import { hasReads, sameKind, SourceKind } from "./source-kind.ts";
import {
  SourceNotLinkedToPerson,
  SourceUnlinkedFromPerson,
  UnlinkSourceFromPerson,
} from "./unlink-source-from-person.command.ts";
import {
  SourceNotLinkedToProject,
  SourceUnlinkedFromProject,
  UnlinkSourceFromProject,
} from "./unlink-source-from-project.command.ts";

export const SourceState = Schema.Union([
  Schema.TaggedStruct("Unborn", {}),
  Schema.TaggedStruct("Active", {
    name: Schema.NonEmptyString,
    kind: SourceKind,
    projectIds: Schema.Array(ProjectId),
    personIds: Schema.Array(PersonId),
  }),
]);
export type SourceState = typeof SourceState.Type;

export const activeSource = Effect.fnUntraced(function* (
  source: SourceState,
  cmd: { readonly spaceId: UserId; readonly sourceId: SourceId; readonly source?: Citation },
) {
  yield* checkSourceAccess(cmd.spaceId);
  if (source._tag !== "Active") return yield* new NoSuchSource({ sourceId: cmd.sourceId });
  yield* checkCitation(cmd.source);
  return source;
});

const withActive =
  (change: (source: Extract<SourceState, { _tag: "Active" }>) => SourceState) =>
  (source: SourceState): SourceState =>
    source._tag === "Active" ? change(source) : source;

export class Source extends Domain.Aggregate("Source", {
  id: SourceKey,
  state: SourceState,
  initial: { _tag: "Unborn" },
  commands: [
    UnlinkSourceFromProject,
    LinkSourceToPerson,
    UnlinkSourceFromPerson,
    ChangeSourceKind,
    LogRead,
  ],
  events: [SourceCreated, SourceLinkedToProject],
  keyOf: (cmd) => sourceKey(cmd.spaceId, cmd.sourceId),
  decide: {
    UnlinkSourceFromProject: Effect.fn(function* (state, cmd) {
      const source = yield* activeSource(state, cmd);
      if (!source.projectIds.includes(cmd.projectId))
        return yield* new SourceNotLinkedToProject({
          sourceId: cmd.sourceId,
          projectId: cmd.projectId,
          projectIds: source.projectIds,
        });
      return [
        new SourceUnlinkedFromProject({ projectId: cmd.projectId, ...(yield* attribution(cmd)) }),
      ];
    }),
    LinkSourceToPerson: Effect.fn(function* (state, cmd) {
      const source = yield* activeSource(state, cmd);
      yield* knownPeople([cmd.personId]);
      if (source.personIds.includes(cmd.personId)) return [];
      return [new SourceLinkedToPerson({ personId: cmd.personId, ...(yield* attribution(cmd)) })];
    }),
    UnlinkSourceFromPerson: Effect.fn(function* (state, cmd) {
      const source = yield* activeSource(state, cmd);
      if (!source.personIds.includes(cmd.personId))
        return yield* new SourceNotLinkedToPerson({
          sourceId: cmd.sourceId,
          personId: cmd.personId,
          personIds: source.personIds,
        });
      return [
        new SourceUnlinkedFromPerson({ personId: cmd.personId, ...(yield* attribution(cmd)) }),
      ];
    }),
    ChangeSourceKind: Effect.fn(function* (state, cmd) {
      const source = yield* activeSource(state, cmd);
      if (sameKind(source.kind, cmd.kind)) return [];
      return [
        new SourceKindChanged({
          kind: cmd.kind,
          previousKind: source.kind,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    LogRead: Effect.fn(function* (state, cmd) {
      const source = yield* activeSource(state, cmd);
      if (!source.projectIds.includes(cmd.projectId))
        return yield* new SourceNotLinkedToProject({
          sourceId: cmd.sourceId,
          projectId: cmd.projectId,
          projectIds: source.projectIds,
        });
      if (!hasReads(source.kind))
        return yield* new SourceKindHasNoReads({ sourceId: cmd.sourceId, kind: source.kind });
      if (DateTime.isGreaterThan(cmd.from, cmd.to))
        return yield* new ReadEndsBeforeItStarts({ from: cmd.from, to: cmd.to });
      return [
        new ReadLogged({
          projectId: cmd.projectId,
          from: cmd.from,
          to: cmd.to,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
  },
  evolve: {
    SourceCreated: (_, e) => ({
      _tag: "Active" as const,
      name: e.name,
      kind: e.kind,
      projectIds: e.projectIds,
      personIds: e.personIds,
    }),
    SourceLinkedToProject: (s, e) =>
      withActive((source) => ({ ...source, projectIds: [...source.projectIds, e.projectId] }))(s),
    SourceUnlinkedFromProject: (s, e) =>
      withActive((source) => ({
        ...source,
        projectIds: source.projectIds.filter((id) => id !== e.projectId),
      }))(s),
    SourceLinkedToPerson: (s, e) =>
      withActive((source) => ({ ...source, personIds: [...source.personIds, e.personId] }))(s),
    SourceUnlinkedFromPerson: (s, e) =>
      withActive((source) => ({
        ...source,
        personIds: source.personIds.filter((id) => id !== e.personId),
      }))(s),
    SourceKindChanged: (s, e) => withActive((source) => ({ ...source, kind: e.kind }))(s),
    ReadLogged: (s) => s,
  },
}) {}
