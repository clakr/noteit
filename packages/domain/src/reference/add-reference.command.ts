import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { AttachmentAlreadyExists } from "../note/attachment-already-exists.rejection.ts";
import { NoSuchUpload } from "../note/no-such-upload.rejection.ts";
import { Attachment, AttachmentRequest } from "../note/note.ts";
import { UnsupportedFileType } from "../note/unsupported-file-type.rejection.ts";
import { UploadTooLarge } from "../note/upload-too-large.rejection.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { LateNote } from "../task/late-note.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { AttachWriteMiddleware } from "../upload-check.middleware.ts";
import { ReferenceId } from "./reference.id.ts";

export class ReferenceAdded extends Domain.Event("ReferenceAdded", {
  taskId: TaskId,
  referenceId: ReferenceId,
  title: Schema.NonEmptyString,
  url: Schema.optionalKey(Schema.NonEmptyString),
  body: Schema.optionalKey(Schema.NonEmptyString),
  files: Schema.Array(Attachment),
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class ReferenceAlreadyExists extends Domain.Rejection(
  "ReferenceAlreadyExists",
  { referenceId: ReferenceId },
  {
    description:
      "The task already has a reference with this referenceId, kept even after it was removed. Pick another id, or resend the original commandId if this was a retry.",
  },
) {}

export class ReferenceHasNoContent extends Domain.Rejection(
  "ReferenceHasNoContent",
  { referenceId: ReferenceId },
  {
    description:
      "A reference needs at least one of url, files and body besides its title. Send the link, the uploaded files or a copy of the material.",
  },
) {}

export class AddReference extends Domain.Command(
  "AddReference",
  {
    middleware: AttachWriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      referenceId: ReferenceId,
      title: Schema.NonEmptyString,
      url: Schema.optionalKey(Schema.NonEmptyString),
      body: Schema.optionalKey(Schema.NonEmptyString),
      files: Schema.optionalKey(Schema.Array(AttachmentRequest)),
      ...Provenance,
    },
    events: [ReferenceAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      ReferenceAlreadyExists,
      ReferenceHasNoContent,
      NoSuchUpload,
      UploadTooLarge,
      UnsupportedFileType,
      AttachmentAlreadyExists,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Add a reference to a task: material its work drew on, such as a website or a file it was sent. " +
        "Give a title and at least one of url, files (uploaded first, see UploadUrl) and body, Markdown that may copy the material's exact words. " +
        "A reference can't be edited: to fix one, remove it with RemoveReference and add it again. " +
        "A reference on a completed task is allowed, and flagged late.",
      "references",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        referenceId: "<new id>",
        title: "<what it is>",
        url: "<link>",
        body: "<Markdown>",
        files: [{ attachmentId: "<uploaded attachment id>", fileName: "<name>" }],
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
