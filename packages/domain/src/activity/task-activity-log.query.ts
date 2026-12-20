import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { findTask, Project } from "../project/project.aggregate.ts";
import { InProject, projectKey } from "../project/project.id.ts";
import { checkProjectAccess } from "../project/project-access.ts";
import { Session } from "../session.middleware.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import {
  ActivityEntry,
  TaskActivity,
  taskActivityKey,
  type TaskLog,
} from "./task-activity.view.ts";

/** Entries per page when the caller doesn't say how many. */
export const DefaultActivityPageSize = 50;
/** The most entries a caller may ask for in one page. */
export const MaxActivityPageSize = 200;

export class NoSuchCursor extends Domain.Rejection(
  "NoSuchCursor",
  { after: Schema.String },
  {
    description:
      "after must be a cursor from an earlier page of the same log. Leave it out to start from the oldest entry.",
  },
) {}

/** A page's cursor: how many entries of the log come before the next page. */
const Cursor = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0));

export class TaskActivityLog extends Domain.Query(
  "TaskActivityLog",
  {
    input: { ...InProject, taskId: TaskId },
    success: ActivityEntry,
    paged: true,
    waitsFor: [TaskActivity],
    middleware: [Session],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, NoSuchCursor],
  },
  {
    description: toolDescription(
      "A task's activity log, oldest first: every write to it, applied or rejected, with its actor and the reason, source and session sent with it. " +
        `A page holds ${DefaultActivityPageSize} entries unless you pass take (at most ${MaxActivityPageSize}) next to input; ` +
        'pass the page\'s cursor as after for the next page. The cursor is null on the last page. Example: {"input":{...},"take":20,"after":"<cursor>"}.',
      { spaceId: "<your userId>", projectId: "<project id>", taskId: "<task id>" },
    ),
  },
) {}

/**
 * The page of a task's activity log that starts after `from` entries, with
 * the cursor `TaskActivityLog` takes as `after` for the next one.
 */
export const activityPage = (log: Option.Option<TaskLog>, from: number, take: number) => {
  const entries = Option.match(log, { onNone: () => [], onSome: (l) => l.entries });
  const to = from + take;
  return {
    entries: entries.slice(from, to),
    cursor: to < entries.length ? String(to) : null,
  };
};

export const TaskActivityLogLive = TaskActivityLog.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    const logs = yield* TaskActivity;
    return Effect.fn(function* ({ spaceId, projectId, taskId }, { after, take }) {
      yield* checkProjectAccess(spaceId);
      const project = yield* projects.get(projectKey(spaceId, projectId));
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      if (findTask(project, taskId) === undefined) return yield* new NoSuchTask({ taskId });
      const log = yield* logs.get(taskActivityKey(spaceId, projectId, taskId)).pipe(Effect.orDie);
      const from =
        after === undefined
          ? 0
          : yield* Schema.decodeUnknownEffect(Cursor)(after).pipe(
              Effect.mapError(() => new NoSuchCursor({ after })),
            );
      return activityPage(log, from, take);
    });
  }),
  { take: { default: DefaultActivityPageSize, max: MaxActivityPageSize } },
);
