import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { LateNote } from "../task/late-note.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { AttachWriteMiddleware } from "../upload-check.middleware.ts";
import { AttachmentAlreadyExists } from "./attachment-already-exists.rejection.ts";
import { NoSuchNote } from "./no-such-note.rejection.ts";
import { NoSuchUpload } from "./no-such-upload.rejection.ts";
import { Attachment, AttachmentRequest } from "./note.ts";
import { NoteId } from "./note.id.ts";
import { UnsupportedFileType } from "./unsupported-file-type.rejection.ts";
import { UploadTooLarge } from "./upload-too-large.rejection.ts";

export class FilesAttached extends Domain.Event("FilesAttached", {
  taskId: TaskId,
  noteId: NoteId,
  attachments: Schema.Array(Attachment),
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AttachFiles extends Domain.Command(
  "AttachFiles",
  {
    middleware: AttachWriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      noteId: NoteId,
      attachments: Schema.NonEmptyArray(AttachmentRequest),
      ...Provenance,
    },
    events: [FilesAttached],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      NoSuchNote,
      NoSuchUpload,
      UploadTooLarge,
      UnsupportedFileType,
      AttachmentAlreadyExists,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Attach files you have uploaded (see UploadUrl) to an existing note. " +
        "Files already attached to this note are left as they are.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<note id>",
        attachments: [{ attachmentId: "<uploaded attachment id>", fileName: "<name>" }],
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
