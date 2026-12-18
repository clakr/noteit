import * as Domain from "@alchemy.run/domain";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";

export class TaskReopened extends Domain.Event("TaskReopened", {
  taskId: TaskId,
  actor: Actor,
}) {}

export class TaskNotCompleted extends Domain.Rejection(
  "TaskNotCompleted",
  { taskId: TaskId, status: TaskStatus },
  {
    description:
      "Only a completed task can be reopened, and this one isn't completed. Leave it as it is.",
  },
) {}

export class ReopenTask extends Domain.Command(
  "ReopenTask",
  {
    middleware: [Session],
    input: { ...InProject, taskId: TaskId },
    events: [TaskReopened],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, TaskNotCompleted],
  },
  {
    description: toolDescription(
      "Reopen a completed task: it moves back to open, and can be changed again.",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
      },
    ),
  },
) {}
