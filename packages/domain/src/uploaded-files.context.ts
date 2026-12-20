import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AttachmentId } from "./note/attachment.id.ts";

export const UploadedFile = Schema.Struct({
  attachmentId: AttachmentId,
  size: Schema.Number,
  contentType: Schema.String,
});
export type UploadedFile = typeof UploadedFile.Type;

export class UploadedFiles extends Domain.RequestContext<UploadedFiles>()(
  "noteit/UploadedFiles",
  Schema.Array(UploadedFile),
) {}
