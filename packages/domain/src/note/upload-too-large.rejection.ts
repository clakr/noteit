import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AttachmentId } from "./attachment.id.ts";

export class UploadTooLarge extends Domain.Rejection(
  "UploadTooLarge",
  { attachmentId: AttachmentId, size: Schema.Number, maxSize: Schema.Number },
  {
    description:
      "The file is bigger than an attachment may be. size and maxSize are in bytes. Shrink or split the file first.",
  },
) {}
