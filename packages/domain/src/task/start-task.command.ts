import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { ForceNeedsReason } from "./force-needs-reason.rejection.ts";
import { ForceInput, OverrodeBlockers } from "./forced-override.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsBlocked } from "./task-is-blocked.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskReopened } from "./reopen-task.command.ts";
import { TaskId } from "./task.id.ts";
import { ViaSubtask } from "./via-subtask.ts";

export class TaskStarted extends Domain.Event("TaskStarted", {
  taskId: TaskId,
  ...ViaSubtask,
  ...OverrodeBlockers,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class TaskNotOpen extends Domain.Rejection(
  "TaskNotOpen",
  { taskId: TaskId, status: TaskStatus },
  {
    description:
      "Only an open task can be started, and this one is already in progress. Leave it, or stop it with StopTask.",
  },
) {}

export class StartTask extends Domain.Command(
  "StartTask",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, ...ForceInput, ...Provenance },
    events: [TaskStarted, TaskReopened],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      TaskNotOpen,
      TaskIsBlocked,
      ForceNeedsReason,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Start an open task: it moves to in progress. Its open ancestors start too, and completed ones are reopened and started, each logged with viaSubtaskId. " +
        "A task, or an ancestor it starts, with an open blocker can't be started unless forced with a reason.",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        force: "<true to go past open blockers, optional>",
        reason: "<why, needed with force>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
