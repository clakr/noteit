import * as Domain from "@alchemy.run/domain";
import { TaskIdOrShort } from "./task.id.ts";

export class NoSuchTask extends Domain.Rejection(
  "NoSuchTask",
  { taskId: TaskIdOrShort },
  {
    description:
      "No task has this taskId. Check it, and on a write the projectId too: the task must be in that project. Create the task with CreateTask if it doesn't exist yet.",
  },
) {}
