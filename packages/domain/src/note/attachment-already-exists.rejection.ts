import * as Domain from "@alchemy.run/domain";
import { AttachmentId } from "./attachment.id.ts";

export class AttachmentAlreadyExists extends Domain.Rejection(
  "AttachmentAlreadyExists",
  { attachmentId: AttachmentId },
  {
    description:
      "This attachmentId is already used in the project, by another note, a reference or a deleted file. Upload the file again under a new attachmentId.",
  },
) {}
