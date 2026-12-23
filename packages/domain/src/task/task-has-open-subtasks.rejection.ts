import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export class TaskHasOpenSubtasks extends Domain.Rejection(
  "TaskHasOpenSubtasks",
  { taskId: TaskId, openSubtasks: Schema.Array(TaskId) },
  {
    description:
      "This task has subtasks, at any depth, that aren't completed yet: openSubtasks lists them. " +
      "Complete those first, or, if it really must be completed now, send the write again with force: true and a reason.",
  },
) {}
