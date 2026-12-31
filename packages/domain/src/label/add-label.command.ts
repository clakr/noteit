import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskIsCompleted } from "../task/task-is-completed.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { LabelIsRetired } from "./label-is-retired.rejection.ts";
import { LabelId } from "./label.id.ts";
import { LabelName } from "./label.ts";
import { UnknownLabel } from "./unknown-label.rejection.ts";

export class LabelAdded extends Domain.Event("LabelAdded", {
  taskId: TaskId,
  labelId: LabelId,
  name: LabelName,
  replaced: Schema.optionalKey(Schema.Struct({ labelId: LabelId, name: LabelName })),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddLabel extends Domain.Command(
  "AddLabel",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, label: Schema.NonEmptyString, ...Provenance },
    events: [LabelAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      UnknownLabel,
      LabelIsRetired,
      ...CitationRejections,
    ],
    reply: { replaced: Schema.NullOr(LabelName) },
  },
  {
    description: toolDescription(
      "Add one of the project's labels to a task. label is its name, ignoring case; an unknown name is rejected with the project's labels, never created. " +
        "A task has only one label from a group, so adding a second replaces the first: the reply's replaced is the name of the label it replaced, or null. " +
        "Adding a label the task already has changes nothing. " +
        "Add a label that gives permission, such as ready-for-agent, only when the user says so.",
      "labels",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        label: "<label name>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
