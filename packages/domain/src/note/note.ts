import * as Schema from "effect/Schema";
import { PersonId } from "../people/person.id.ts";
import { AttachmentId } from "./attachment.id.ts";
import { NoteId } from "./note.id.ts";
import { ContentType, FileSize } from "./upload-rules.ts";

/** A file attached to a note, as it was found in storage when it was attached. */
export const Attachment = Schema.Struct({
  attachmentId: AttachmentId,
  fileName: Schema.NonEmptyString,
  contentType: ContentType,
  size: FileSize,
});
export type Attachment = typeof Attachment.Type;

/** An attachment on a note. A deleted one keeps its record, without its file. */
export const AttachmentRecord = Schema.Struct({ ...Attachment.fields, deleted: Schema.Boolean });
export type AttachmentRecord = typeof AttachmentRecord.Type;

/** Where an FYI stands: open until the people it is for have been told. */
export const FyiStatus = Schema.Literals(["open", "resolved"]);

/** The people an FYI note is addressed to, and whether they have been told. */
export const Fyi = Schema.Struct({ to: Schema.Array(PersonId), status: FyiStatus });
export type Fyi = typeof Fyi.Type;

/** A Markdown note on a task, with its attachments. An FYI note also has `fyi`. */
export const Note = Schema.Struct({
  noteId: NoteId,
  body: Schema.NonEmptyString,
  /** Whether it was written after its task was completed: a late note. */
  late: Schema.Boolean,
  attachments: Schema.Array(AttachmentRecord),
  fyi: Schema.NullOr(Fyi),
});
export type Note = typeof Note.Type;

/** A file to attach: the attachmentId it was uploaded under, and the name to show for it. */
export const AttachmentRequest = Schema.Struct({
  attachmentId: AttachmentId,
  fileName: Schema.NonEmptyString,
}).annotate({
  description: '{"attachmentId":"<id the file was uploaded under>","fileName":"<name to show>"}',
});
export type AttachmentRequest = typeof AttachmentRequest.Type;
