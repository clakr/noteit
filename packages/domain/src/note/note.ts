import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { PersonId } from "../people/person.id.ts";
import { AttachmentId } from "./attachment.id.ts";
import { NoteId } from "./note.id.ts";
import { ContentType, FileSize } from "./upload-rules.ts";

export const Attachment = Schema.Struct({
  attachmentId: AttachmentId,
  fileName: Schema.NonEmptyString,
  contentType: ContentType,
  size: FileSize,
});
export type Attachment = typeof Attachment.Type;

export const AttachmentRecord = Schema.Struct({ ...Attachment.fields, deleted: Schema.Boolean });
export type AttachmentRecord = typeof AttachmentRecord.Type;

export const FyiStatus = Schema.Literals(["open", "resolved"]);

export const Fyi = Schema.Struct({ to: Schema.Array(PersonId), status: FyiStatus });
export type Fyi = typeof Fyi.Type;

export const Note = Schema.Struct({
  noteId: NoteId,
  body: Schema.NonEmptyString,
  late: Schema.Boolean,
  attachments: Schema.Array(AttachmentRecord),
  fyi: Schema.NullOr(Fyi),
  replacedBy: Schema.NullOr(NoteId).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
});
export type Note = typeof Note.Type;

export const AttachmentRequest = Schema.Struct({
  attachmentId: AttachmentId,
  fileName: Schema.NonEmptyString,
}).annotate({
  description: '{"attachmentId":"<id the file was uploaded under>","fileName":"<name to show>"}',
});
export type AttachmentRequest = typeof AttachmentRequest.Type;
