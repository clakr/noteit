import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { NoSuchSection } from "../project/no-such-section.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { SectionId } from "../project/section.id.ts";
import { toolDescription } from "../tool-description.ts";
import { CompletionCycle } from "./completion-cycle.rejection.ts";
import { NoSuchParentTask } from "./no-such-parent-task.rejection.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskReopened } from "./reopen-task.command.ts";
import { TaskId } from "./task.id.ts";

export class TaskMoved extends Domain.Event("TaskMoved", {
  taskId: TaskId,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class TaskUnderItself extends Domain.Rejection(
  "TaskUnderItself",
  { taskId: TaskId, parentId: TaskId },
  {
    description:
      "A task can't be moved under itself or one of its own subtasks. Pick a parent outside the task's subtree.",
  },
) {}

export class MoveTask extends Domain.Command(
  "MoveTask",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      ...Provenance,
      taskId: TaskId,
      sectionId: Schema.optionalKey(Schema.NullOr(SectionId)),
      parentId: Schema.optionalKey(Schema.NullOr(TaskId)),
    },
    events: [TaskMoved, TaskReopened],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      NoSuchSection,
      NoSuchParentTask,
      TaskUnderItself,
      CompletionCycle,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Move a task to another section or another parent within its project. " +
        "Leave out what stays the same; null takes the task out of its section, or makes it a top-level task. " +
        "Completed ancestors of its new place are reopened, each logged with viaSubtaskId.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        sectionId: "<section id or null, optional>",
        parentId: "<parent task id or null, optional>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
