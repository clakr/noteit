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
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

export class TaskRetitled extends Domain.Event("TaskRetitled", {
  taskId: TaskId,
  title: Schema.NonEmptyString,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class TaskDescriptionEdited extends Domain.Event("TaskDescriptionEdited", {
  taskId: TaskId,
  description: Schema.String,
  previousDescription: Schema.String,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class EditTask extends Domain.Command(
  "EditTask",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      ...Provenance,
      taskId: TaskId,
      title: Schema.optionalKey(Schema.NonEmptyString),
      description: Schema.optionalKey(Schema.String),
    },
    events: [TaskRetitled, TaskDescriptionEdited],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, TaskIsCompleted, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Change a task's title, its Markdown description, or both. Leave out what stays the same. " +
        "The previous description is kept.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        title: "<new title, optional>",
        description: "<new Markdown, optional>",
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
