import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { LateNote } from "../task/late-note.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { LabelId } from "./label.id.ts";
import { LabelName } from "./label.ts";
import { UnknownLabel } from "./unknown-label.rejection.ts";

export class LabelRemoved extends Domain.Event("LabelRemoved", {
  taskId: TaskId,
  labelId: LabelId,
  name: LabelName,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class RemoveLabel extends Domain.Command(
  "RemoveLabel",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, label: Schema.NonEmptyString, ...Provenance },
    events: [LabelRemoved],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, UnknownLabel, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Remove a label from a task. label is its name, ignoring case. Removing one the task doesn't have changes nothing. " +
        "Allowed on a completed task, flagged as a late note.",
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
