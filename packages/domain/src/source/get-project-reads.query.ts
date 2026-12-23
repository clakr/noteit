import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { Project } from "../project/project.aggregate.ts";
import { InProject, projectKey } from "../project/project.id.ts";
import { checkProjectAccess } from "../project/project-access.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { LoggedRead, ProjectReads } from "./project-reads.view.ts";
import { byStart, cursorOf } from "./read-cursor.ts";
import { ShownCitation } from "./citation.ts";
import { showProvenance } from "./shown-citation.ts";
import { SourceId } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";
import { SourceList } from "./source-list.view.ts";

export const SourceReads = Schema.Struct({
  sourceId: SourceId,
  name: Schema.NonEmptyString,
  kind: SourceKind,
  cursor: Schema.NullOr(Schema.DateTimeUtc),
  reads: Schema.Array(
    Schema.Struct({ ...LoggedRead.fields, source: Schema.optionalKey(ShownCitation) }),
  ),
});

export const ProjectReadsResult = Schema.Struct({ sources: Schema.Array(SourceReads) });
export type ProjectReadsResult = typeof ProjectReadsResult.Type;

export class GetProjectReads extends Domain.Query(
  "GetProjectReads",
  {
    input: InProject,
    success: ProjectReadsResult,
    waitsFor: [SourceList, ProjectReads],
    middleware: [Session],
    rejects: [NoAccess, NoSuchProject],
  },
  {
    description: toolDescription(
      "Each source linked to a project, oldest first, as { sourceId, name, kind, cursor, reads }, with only this project's reads. " +
        "cursor is where the project's next read of the source starts: the furthest point read with no gaps, or null before its first read. " +
        "reads are ordered by from, each { from, to, forTaskId?, at, commandId, actor, reason?, source?, session? }, where source is the cited source with its name and kind now. " +
        "A read with forTaskId was done for that task alone and doesn't move the cursor.",
      { spaceId: "<your userId>", projectId: "<project id>" },
    ),
  },
) {}

export const GetProjectReadsLive = GetProjectReads.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    const lists = yield* SourceList;
    const projectReads = yield* ProjectReads;
    return Effect.fn(function* ({ spaceId, projectId }) {
      yield* checkProjectAccess(spaceId);
      const key = projectKey(spaceId, projectId);
      const project = yield* projects.get(key);
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      const logged = yield* projectReads.get(key).pipe(Effect.orDie);
      const show = showProvenance(list);
      const allReads = Option.match(logged, { onNone: () => [], onSome: (r) => r.reads });
      const linked = Option.match(list, { onNone: () => [], onSome: (l) => l.sources }).filter(
        (source) => source.projectIds.includes(projectId),
      );
      return {
        sources: linked.map((source) => {
          const reads = byStart(allReads.filter((read) => read.sourceId === source.sourceId)).map(
            ({ sourceId: _sourceId, ...read }) => show(read),
          );
          return {
            sourceId: source.sourceId,
            name: source.name,
            kind: source.kind,
            cursor: cursorOf(reads.filter((read) => read.forTaskId === undefined)),
            reads,
          };
        }),
      };
    });
  }),
);
