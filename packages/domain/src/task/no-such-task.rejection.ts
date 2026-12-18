import * as Domain from "@alchemy.run/domain";
import { TaskId } from "./task.id.ts";

export class NoSuchTask extends Domain.Rejection(
  "NoSuchTask",
  { taskId: TaskId },
  {
    description:
      "This project has no task with this taskId. Check the projectId and the taskId, or create the task with CreateTask.",
  },
) {}
