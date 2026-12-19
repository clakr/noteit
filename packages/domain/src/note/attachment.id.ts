import * as Schema from "effect/Schema";

/** The id a client chooses for an attachment, unique within its project. It names the uploaded file too. */
export const AttachmentId = Schema.NonEmptyString.pipe(Schema.brand("AttachmentId"));
export type AttachmentId = typeof AttachmentId.Type;
