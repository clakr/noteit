import * as Domain from "@alchemy.run/domain";
import { ProjectId } from "../project/project.id.ts";
import { TaskId } from "./task.id.ts";

export class TaskNotInProject extends Domain.Rejection(
  "TaskNotInProject",
  { taskId: TaskId, projectId: ProjectId },
  {
    description:
      "This project has no task with this taskId. blocks and followUpOf only link two tasks in the same project; " +
      "to link a task in another project, use AddRelatesTo. Otherwise check the taskId.",
  },
) {}
