import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Project } from "../project/project.aggregate.ts";
import { type ProjectId, projectIdOf, spaceOf } from "../project/project.id.ts";
import { TaskId } from "../task/task.id.ts";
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

/**
 * How the task whose log an entry is in relates to the other task of a
 * blocks or followUpOf change, which both tasks' logs show.
 */
export const TaskLink = Schema.Struct({
  relation: Schema.Literals(["blocked by", "blocks", "follow-up of", "followed up by"]),
  taskId: TaskId,
});
export type TaskLink = typeof TaskLink.Type;

/** What came of a write: the event it recorded, or the rejection its sender received. */
export const ActivityOutcome = Schema.Union([
  Schema.TaggedStruct("Applied", {
    event: Schema.JsonObject,
    /** For a blocks or followUpOf change: this task's side of the link. */
    link: Schema.optionalKey(TaskLink),
    /** Set in the log of the completed task a late note reached. */
    late: Schema.optionalKey(Schema.Literal(true)),
  }),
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
}: ProjectEvent): Schema.JsonObject => change;

type ProjectEvent = Domain.Aggregate.EventOf<typeof Project>;

/**
 * Both sides of the link a blocks or followUpOf change is about: `onTask`
 * as the task the event names as taskId sees it, and `onLinked` as the task
 * at the other end (`onTask.taskId`) sees it.
 */
const linkSides = (
  event: ProjectEvent,
): { readonly onTask: TaskLink; readonly onLinked: TaskLink } | undefined => {
  switch (event._tag) {
    case "BlockerAdded":
    case "BlockerRemoved":
      return {
        onTask: { relation: "blocked by", taskId: event.blockerId },
        onLinked: { relation: "blocks", taskId: event.taskId },
      };
    case "FollowUpOfAdded":
    case "FollowUpOfRemoved":
      return {
        onTask: { relation: "follow-up of", taskId: event.of },
        onLinked: { relation: "followed up by", taskId: event.taskId },
      };
    default:
      return undefined;
  }
};

/**
 * Whether a late note landed in this log. A blocks or followUpOf change is
 * late for the task at its other end, the only one of the two that may be
 * completed; every other late change is late for the task it names.
 */
const isLateFor = (event: ProjectEvent, side: "task" | "linkedTask"): boolean =>
  "late" in event &&
  event.late === true &&
  (linkSides(event) === undefined ? side === "task" : side === "linkedTask");

const applied = (
  log: TaskLog,
  event: ProjectEvent,
  at: ActivityEntry["at"],
  commandId: string,
  side: "task" | "linkedTask",
): TaskLog => {
  const sides = linkSides(event);
  const link = side === "task" ? sides?.onTask : sides?.onLinked;
  return appended(log, {
    at,
    commandId,
    actor: event.actor,
    ...provenanceOf(event),
    outcome: {
      _tag: "Applied",
      event: changeOf(event),
      ...(link === undefined ? {} : { link }),
      ...(isLateFor(event, side) ? { late: true as const } : {}),
    },
  });
};

/**
 * Every write to each task, applied or rejected, oldest first: an
 * append-only log read through TaskActivityLog, never served itself. A
 * blocks or followUpOf change is in both its tasks' logs. Its
 * props are a thunk: the Api's rejection recorder, which every project
 * command lists, reads it.
 */
export class TaskActivity extends Domain.View("TaskActivity", () => ({
  from: [Project, RejectedWrites],
  key: TaskActivityKey,
  keyOf: {
    Project: {
      task: ({ event, source }) =>
        "taskId" in event
          ? taskActivityKey(spaceOf(source.id), projectIdOf(source.id), event.taskId)
          : undefined,
      linkedTask: ({ event, source }) => {
        const linked = linkSides(event)?.onTask.taskId;
        return linked === undefined
          ? undefined
          : taskActivityKey(spaceOf(source.id), projectIdOf(source.id), linked);
      },
    },
    RejectedWrites: ({ event, source }) => rejectedWriteLog(source.id, event.target),
  },
  state: TaskLog,
  initial: { entries: [] },
  evolve: {
    Project: {
      task: (log, event, { at, envelope }) => applied(log, event, at, envelope.commandId, "task"),
      linkedTask: (log, event, { at, envelope }) =>
        applied(log, event, at, envelope.commandId, "linkedTask"),
    },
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
