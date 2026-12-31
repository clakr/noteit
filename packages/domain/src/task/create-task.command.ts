import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { LabelAdded } from "../label/add-label.command.ts";
import { LabelIsRetired } from "../label/label-is-retired.rejection.ts";
import { LabelsShareGroup } from "../label/labels-share-group.rejection.ts";
import { UnknownLabel } from "../label/unknown-label.rejection.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { NoSuchSection } from "../project/no-such-section.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { SectionId } from "../project/section.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchParentTask } from "./no-such-parent-task.rejection.ts";
import { TaskReopened } from "./reopen-task.command.ts";
import { TaskIndexed } from "./task-index.aggregate.ts";
import { TaskId } from "./task.id.ts";

export class TaskCreated extends Domain.Event("TaskCreated", {
  taskId: TaskId,
  title: Schema.NonEmptyString,
  description: Schema.String,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class TaskAlreadyExists extends Domain.Rejection(
  "TaskAlreadyExists",
  { taskId: TaskId },
  {
    description: "Your space already has a task with this taskId. Pick another taskId.",
  },
) {}

export class CreateTask extends Domain.Command(
  "CreateTask",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      ...Provenance,
      taskId: TaskId,
      title: Schema.NonEmptyString,
      description: Schema.optionalKey(Schema.String),
      sectionId: Schema.optionalKey(SectionId),
      parentId: Schema.optionalKey(TaskId),
      labels: Schema.optionalKey(Schema.Array(Schema.NonEmptyString)).annotateKey({
        description: "Names of the project's labels to add, at most one from each group.",
      }),
    },
    events: [TaskCreated, LabelAdded, TaskReopened, TaskIndexed],
    rejects: [
      NoAccess,
      NoSuchProject,
      TaskAlreadyExists,
      NoSuchSection,
      NoSuchParentTask,
      UnknownLabel,
      LabelIsRetired,
      LabelsShareGroup,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Create an open, untriaged task in a project. description is Markdown. " +
        "Give a parentId to make it a subtask of another task in the same project, at any depth; completed ancestors are reopened, each logged with viaSubtaskId. " +
        "sectionId is optional and independent of the parent's section. " +
        "labels names the project's labels to add, ignoring case; an unknown name is rejected, and a subtask takes none from its parent. " +
        "For a task made from chat messages, source cites the chat with from and to, the first and last message it came from. " +
        "Choose a new taskId and reuse it, with the same commandId, when you retry.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<new id>",
        title: "<title>",
        description: "<Markdown, optional>",
        sectionId: "<section id, optional>",
        parentId: "<parent task id, optional>",
        labels: ["<label name, optional>"],
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
