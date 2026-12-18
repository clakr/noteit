import * as Domain from "@alchemy.run/domain";
import { TaskId } from "./task.id.ts";

export class TaskIsCompleted extends Domain.Rejection(
  "TaskIsCompleted",
  { taskId: TaskId },
  {
    description:
      "This task is completed, and a completed task can't be changed. Reopen it with ReopenTask first.",
  },
) {}
