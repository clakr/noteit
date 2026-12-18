import * as Domain from "@alchemy.run/domain";
import { TaskId } from "./task.id.ts";

export class NoSuchParentTask extends Domain.Rejection(
  "NoSuchParentTask",
  { parentId: TaskId },
  {
    description:
      "The parent must be a task in this same project, and this project has no task with this parentId. Use a task of the same project as the parent, or leave parentId out.",
  },
) {}
