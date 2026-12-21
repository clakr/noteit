import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Project } from "../project/project.aggregate.ts";
import { type ProjectId, projectIdOf, spaceOf } from "../project/project.id.ts";
import { TaskId } from "../task/task.id.ts";
import type { UserId } from "../user/user.id.ts";
import { provenanceOf, RecordedProvenance } from "./provenance.ts";
import type { WriteTarget } from "./record-rejected-write.command.ts";
import { RejectedWrites } from "./rejected-writes.aggregate.ts";

export const TaskActivityKey = Schema.NonEmptyString.pipe(Schema.brand("TaskActivityKey"));
export type TaskActivityKey = typeof TaskActivityKey.Type;

export const taskActivityKey = (
  spaceId: UserId,
  projectId: ProjectId,
  taskId: TaskId,
): TaskActivityKey =>
  TaskActivityKey.make([spaceId, projectId, taskId].map(encodeURIComponent).join("/"));

export const rejectedWriteLog = (space: UserId, target: WriteTarget): TaskActivityKey | undefined =>
  target.projectId !== null && target.taskId !== null && target.spaceId === space
    ? taskActivityKey(target.spaceId, target.projectId, target.taskId)
    : undefined;

export const TaskLink = Schema.Struct({
  relation: Schema.Literals(["blocked by", "blocks", "follow-up of", "followed up by"]),
  taskId: TaskId,
});
export type TaskLink = typeof TaskLink.Type;

export const ActivityOutcome = Schema.Union([
  Schema.TaggedStruct("Applied", {
    event: Schema.JsonObject,
    link: Schema.optionalKey(TaskLink),
    late: Schema.optionalKey(Schema.Literal(true)),
  }),
  Schema.TaggedStruct("Rejected", {
    command: Schema.NonEmptyString,
    rejection: Schema.JsonObject,
  }),
]);

export const ActivityEntry = Schema.Struct({
  at: Schema.DateTimeUtc,
  commandId: Schema.NullOr(Schema.String),
  actor: Actor,
  ...RecordedProvenance,
  outcome: ActivityOutcome,
});
export type ActivityEntry = typeof ActivityEntry.Type;

export const TaskLog = Schema.Struct({ entries: Schema.Array(ActivityEntry) });
export type TaskLog = typeof TaskLog.Type;

const appended = (log: TaskLog, entry: ActivityEntry): TaskLog => ({
  entries: [...log.entries, entry],
});

const changeOf = ({
  actor: _actor,
  reason: _reason,
  source: _source,
  session: _session,
  ...change
}: ProjectEvent): Schema.JsonObject => {
  if (change._tag !== "TaskCompleted") return change;
  const { completedAt: _completedAt, ...completed } = change;
  return completed;
};

type ProjectEvent = Domain.Aggregate.EventOf<typeof Project>;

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

export class TaskActivity extends Domain.View("TaskActivity", {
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
}) {}
