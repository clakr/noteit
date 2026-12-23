import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { provenanceOf, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { ProjectKey, projectKey } from "../project/project.id.ts";
import { TaskId } from "../task/task.id.ts";
import { byStart } from "./read-cursor.ts";
import { ReadSpan } from "./read-span.ts";
import { Source } from "./source.aggregate.ts";
import { SourceId, sourceIdOf, spaceOfSource } from "./source.id.ts";

export const LoggedRead = Schema.Struct({
  ...ReadSpan,
  forTaskId: Schema.optionalKey(TaskId),
  at: Schema.DateTimeUtc,
  commandId: Schema.String,
  actor: Actor,
  ...RecordedProvenance,
});
export type LoggedRead = typeof LoggedRead.Type;

export const ProjectRead = Schema.Struct({ sourceId: SourceId, ...LoggedRead.fields });
export type ProjectRead = typeof ProjectRead.Type;

const ProjectReadsState = Schema.Struct({ reads: Schema.Array(ProjectRead) });

export const readsForTask = (
  state: Option.Option<typeof ProjectReadsState.Type>,
  taskId: TaskId,
): Array<ProjectRead> =>
  byStart(
    Option.match(state, { onNone: () => [], onSome: (s) => s.reads }).filter(
      (read) => read.forTaskId === taskId,
    ),
  );

export class ProjectReads extends Domain.View("ProjectReads", {
  from: [Source],
  key: ProjectKey,
  keyOf: {
    ReadLogged: ({ event, source }) => projectKey(spaceOfSource(source.id), event.projectId),
  },
  state: ProjectReadsState,
  initial: { reads: [] },
  evolve: {
    ReadLogged: (state, e, { at, envelope, source }) => ({
      reads: [
        ...state.reads,
        {
          sourceId: sourceIdOf(source.id),
          from: e.from,
          to: e.to,
          ...(e.forTaskId === undefined ? {} : { forTaskId: e.forTaskId }),
          at,
          commandId: envelope.commandId,
          actor: e.actor,
          ...provenanceOf(e),
        },
      ],
    }),
  },
}) {}
