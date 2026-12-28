import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { AttachmentId } from "../note/attachment.id.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { LateNote } from "../task/late-note.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { ReferenceId } from "./reference.id.ts";

export class ReferenceRemoved extends Domain.Event("ReferenceRemoved", {
  taskId: TaskId,
  referenceId: ReferenceId,
  attachmentIds: Schema.Array(AttachmentId),
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NoSuchReference extends Domain.Rejection(
  "NoSuchReference",
  { taskId: TaskId, referenceId: ReferenceId, references: Schema.Array(ReferenceId) },
  {
    description:
      "The task has no reference with this referenceId. references lists the ones it has; send one of those.",
  },
) {}

export class RemoveReference extends Domain.Command(
  "RemoveReference",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      referenceId: ReferenceId,
      ...Provenance,
    },
    events: [ReferenceRemoved],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, NoSuchReference, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Remove a reference from a task and delete its files. The task keeps a record that the reference existed, marked removed. " +
        "A reference can't be edited: to fix one, remove it and add it again under a new referenceId.",
      "references",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        referenceId: "<reference id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
