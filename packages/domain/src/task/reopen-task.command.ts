import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";
import { ViaSubtask } from "./via-subtask.ts";

export class TaskReopened extends Domain.Event("TaskReopened", {
  taskId: TaskId,
  ...ViaSubtask,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class TaskNotCompleted extends Domain.Rejection(
  "TaskNotCompleted",
  { taskId: TaskId, status: TaskStatus },
  {
    description:
      "This task isn't completed, and only a completed task can be reopened or given a revisit date. Leave it as it is.",
  },
) {}

export class ReopenTask extends Domain.Command(
  "ReopenTask",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, ...Provenance },
    events: [TaskReopened],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, TaskNotCompleted, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Reopen a completed task: it moves back to open, and can be changed again. Its completed ancestors are reopened too, each logged with viaSubtaskId. " +
        "Reopening clears its completion, revisitOn included.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
