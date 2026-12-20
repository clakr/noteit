import * as Schema from "effect/Schema";

export const AttachmentId = Schema.NonEmptyString.pipe(Schema.brand("AttachmentId"));
export type AttachmentId = typeof AttachmentId.Type;
