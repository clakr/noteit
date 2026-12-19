import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AttachmentId } from "./attachment.id.ts";

export class UnsupportedFileType extends Domain.Rejection(
  "UnsupportedFileType",
  {
    attachmentId: AttachmentId,
    contentType: Schema.String,
    allowedTypes: Schema.Array(Schema.String),
  },
  {
    description:
      "Only images and PDFs can be attached. allowedTypes lists the types an attachment may have; convert the file to one of them.",
  },
) {}
