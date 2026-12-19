import * as Domain from "@alchemy.run/domain";
import { Provenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

export class TaskCompleted extends Domain.Event("TaskCompleted", {
  taskId: TaskId,
  actor: Actor,
  ...Provenance,
}) {}

export class CompleteTask extends Domain.Command(
  "CompleteTask",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, ...Provenance },
    events: [TaskCompleted],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, TaskIsCompleted],
  },
  {
    description: toolDescription(
      "Complete an open or in-progress task. A completed task can't be changed until it is reopened.",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
      },
    ),
  },
) {}
