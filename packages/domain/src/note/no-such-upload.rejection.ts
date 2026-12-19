import * as Domain from "@alchemy.run/domain";
import { AttachmentId } from "./attachment.id.ts";

export class NoSuchUpload extends Domain.Rejection(
  "NoSuchUpload",
  { attachmentId: AttachmentId },
  {
    description:
      "No file has been uploaded under this attachmentId. Ask for a URL with UploadUrl, PUT the file to it before it expires, then attach it.",
  },
) {}
