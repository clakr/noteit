import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AttachmentId } from "./note/attachment.id.ts";

/** A file found in storage under the attachmentId it was uploaded with. */
export const UploadedFile = Schema.Struct({
  attachmentId: AttachmentId,
  size: Schema.Number,
  contentType: Schema.String,
});
export type UploadedFile = typeof UploadedFile.Type;

/**
 * The files a write's attachments name, as storage had them when the request
 * came in. Files that weren't there are left out. A project's `decide` checks
 * each attachment against it, since it can't reach storage itself.
 */
export class UploadedFiles extends Domain.RequestContext<UploadedFiles>()(
  "noteit/UploadedFiles",
  Schema.Array(UploadedFile),
) {}
