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
import { AttachmentId } from "./attachment.id.ts";
import { NoSuchNote } from "./no-such-note.rejection.ts";
import { NoteId } from "./note.id.ts";

export class AttachmentDeleted extends Domain.Event("AttachmentDeleted", {
  taskId: TaskId,
  noteId: NoteId,
  attachmentId: AttachmentId,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NoSuchAttachment extends Domain.Rejection(
  "NoSuchAttachment",
  { noteId: NoteId, attachmentId: AttachmentId, attachments: Schema.Array(AttachmentId) },
  {
    description:
      "The note has no attachment with this attachmentId. attachments lists the ones it has; send one of those.",
  },
) {}

export class DeleteAttachment extends Domain.Command(
  "DeleteAttachment",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      noteId: NoteId,
      attachmentId: AttachmentId,
      ...Provenance,
    },
    events: [AttachmentDeleted],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      NoSuchNote,
      NoSuchAttachment,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Delete an attachment's file. The note keeps a record that the attachment existed, marked deleted.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<note id>",
        attachmentId: "<attachment id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
