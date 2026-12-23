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
      "taskId, the task or an ancestor the start would start, has open blockers (openBlockers); on completion, openSubtasks lists its open subtasks too. " +
      "Complete them first, or send the write again with force: true and a reason.",
  },
) {}
