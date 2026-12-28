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
import { FilesAttached } from "./attach-files.command.ts";
import { NoSuchUpload } from "./no-such-upload.rejection.ts";
import { AttachmentRequest } from "./note.ts";
import { NoteId } from "./note.id.ts";
import { NoteAlreadyExists } from "./note-already-exists.rejection.ts";
import { UnsupportedFileType } from "./unsupported-file-type.rejection.ts";
import { UploadTooLarge } from "./upload-too-large.rejection.ts";

export class NoteAdded extends Domain.Event("NoteAdded", {
  taskId: TaskId,
  noteId: NoteId,
  body: Schema.NonEmptyString,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddNote extends Domain.Command(
  "AddNote",
  {
    middleware: AttachWriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      noteId: NoteId,
      body: Schema.NonEmptyString,
      attachments: Schema.optionalKey(Schema.Array(AttachmentRequest)),
      ...Provenance,
    },
    events: [NoteAdded, FilesAttached],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      NoteAlreadyExists,
      NoSuchUpload,
      UploadTooLarge,
      UnsupportedFileType,
      AttachmentAlreadyExists,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Write a Markdown note on a task, optionally with files you have uploaded (see UploadUrl). " +
        "A note on a completed task is allowed, and flagged as a late note.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<new id>",
        body: "<Markdown>",
        attachments: [{ attachmentId: "<uploaded attachment id>", fileName: "<name>" }],
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
