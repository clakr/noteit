import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export class TaskIsBlocked extends Domain.Rejection(
  "TaskIsBlocked",
  {
    taskId: TaskId,
    openBlockers: Schema.Array(TaskId),
    openSubtasks: Schema.optionalKey(Schema.Array(TaskId)),
  },
  {
    description:
      "This task is blocked: openBlockers lists the tasks blocking it that aren't completed yet. " +
      "When completing, openSubtasks lists its subtasks that aren't completed, which a force would also go past. " +
      "When starting a subtask, taskId may be an ancestor the start would start too. " +
      "Complete those first, or, if it really must go ahead, send the write again with force: true and a reason.",
  },
) {}
