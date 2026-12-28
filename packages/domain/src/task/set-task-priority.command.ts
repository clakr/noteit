import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { ScaleLevel } from "./priority-level.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

export class TaskPrioritySet extends Domain.Event("TaskPrioritySet", {
  taskId: TaskId,
  level: ScaleLevel,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class LevelNotInScale extends Domain.Rejection(
  "LevelNotInScale",
  { level: Schema.String, scale: Schema.Array(Schema.String) },
  {
    description:
      "This level isn't on the project's priority scale. Use one of the levels in scale.",
  },
) {}

export class SetTaskPriority extends Domain.Command(
  "SetTaskPriority",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, level: Schema.NonEmptyString, ...Provenance },
    events: [TaskPrioritySet],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      LevelNotInScale,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Set a task's priority level: p1, p2 or p3, from most to least important. New tasks are untriaged until a level is set.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        level: "p1",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
