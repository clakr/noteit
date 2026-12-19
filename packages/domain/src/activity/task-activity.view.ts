import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Project } from "../project/project.aggregate.ts";
import { type ProjectId, projectIdOf, spaceOf } from "../project/project.id.ts";
import type { TaskId } from "../task/task.id.ts";
import type { UserId } from "../user/user.id.ts";
import { Provenance, provenanceOf } from "./provenance.ts";
import type { WriteTarget } from "./record-rejected-write.command.ts";
import { RejectedWrites } from "./rejected-writes.aggregate.ts";

/** The key of one task's activity log: its space, its project and its own id. */
export const TaskActivityKey = Schema.NonEmptyString.pipe(Schema.brand("TaskActivityKey"));
export type TaskActivityKey = typeof TaskActivityKey.Type;

export const taskActivityKey = (
  spaceId: UserId,
  projectId: ProjectId,
  taskId: TaskId,
): TaskActivityKey =>
  TaskActivityKey.make([spaceId, projectId, taskId].map(encodeURIComponent).join("/"));

/**
 * The log a rejected write recorded in a space belongs in: its task's, when
 * it was aimed at a task in that same space. A write rejected in another
 * user's space stays in its actor's own space.
 */
export const rejectedWriteLog = (space: UserId, target: WriteTarget): TaskActivityKey | undefined =>
  target.projectId !== null && target.taskId !== null && target.spaceId === space
    ? taskActivityKey(target.spaceId, target.projectId, target.taskId)
    : undefined;

/** What came of a write: the event it recorded, or the rejection its sender received. */
export const ActivityOutcome = Schema.Union([
  Schema.TaggedStruct("Applied", { event: Schema.JsonObject }),
  Schema.TaggedStruct("Rejected", {
    command: Schema.NonEmptyString,
    rejection: Schema.JsonObject,
  }),
]);

/** One entry of an activity log. */
export const ActivityEntry = Schema.Struct({
  at: Schema.DateTimeUtc,
  /** The id of the command that made the write: always there for an applied one. */
  commandId: Schema.NullOr(Schema.String),
  actor: Actor,
  ...Provenance,
  outcome: ActivityOutcome,
});
export type ActivityEntry = typeof ActivityEntry.Type;

export const TaskLog = Schema.Struct({ entries: Schema.Array(ActivityEntry) });
export type TaskLog = typeof TaskLog.Type;

const appended = (log: TaskLog, entry: ActivityEntry): TaskLog => ({
  entries: [...log.entries, entry],
});

/** A project event as the log shows it: without the actor and provenance, which the entry holds. */
const changeOf = ({
  actor: _actor,
  reason: _reason,
  source: _source,
  session: _session,
  ...change
}: Domain.Aggregate.EventOf<typeof Project>): Schema.JsonObject => change;

/**
 * Every write to each task, applied or rejected, oldest first: an
 * append-only log read through TaskActivityLog, never served itself. Its
 * props are a thunk: the Api's rejection recorder, which every project
 * command lists, reads it.
 */
export class TaskActivity extends Domain.View("TaskActivity", () => ({
  from: [Project, RejectedWrites],
  key: TaskActivityKey,
  keyOf: {
    Project: ({ event, source }) =>
      "taskId" in event
        ? taskActivityKey(spaceOf(source.id), projectIdOf(source.id), event.taskId)
        : undefined,
    RejectedWrites: ({ event, source }) => rejectedWriteLog(source.id, event.target),
  },
  state: TaskLog,
  initial: { entries: [] },
  evolve: {
    Project: (log, event, { at, envelope }) =>
      appended(log, {
        at,
        commandId: envelope.commandId,
        actor: event.actor,
        ...provenanceOf(event),
        outcome: { _tag: "Applied", event: changeOf(event) },
      }),
    RejectedWrites: (log, event, { at }) =>
      appended(log, {
        at,
        commandId: event.commandId,
        actor: event.actor,
        ...provenanceOf(event),
        outcome: { _tag: "Rejected", command: event.command, rejection: event.rejection },
      }),
  },
})) {}
