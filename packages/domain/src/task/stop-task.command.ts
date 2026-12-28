import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";

export class TaskStopped extends Domain.Event("TaskStopped", {
  taskId: TaskId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class TaskNotInProgress extends Domain.Rejection(
  "TaskNotInProgress",
  { taskId: TaskId, status: TaskStatus },
  {
    description:
      "Only an in-progress task can be stopped, and this one is open. Start it with StartTask first, or leave it open.",
  },
) {}

export class StopTask extends Domain.Command(
  "StopTask",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      ...Provenance,
      reason: Schema.NonEmptyString.annotate({
        description: "Why the task is stopped, such as that it was started by mistake.",
      }),
    },
    events: [TaskStopped],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      TaskNotInProgress,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Stop an in-progress task without completing it: it moves back to open. Its ancestors stay in progress. " +
        "A started task stays in progress while parked, so stop one only when it was started by mistake, and say why in reason.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        reason: "Started by mistake",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
