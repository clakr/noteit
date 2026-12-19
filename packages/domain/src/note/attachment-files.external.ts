import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** The stored files of attachments, as far as the model changes them. */
export class AttachmentFiles extends Domain.ExternalSystem("AttachmentFiles", {
  /** Removes the file stored under `key`. Removing one that isn't there succeeds. */
  remove: { args: { key: Schema.String } },
}) {}

/** Attachment files that are never stored, for tests: removing one always succeeds. */
export const noAttachmentFiles = AttachmentFiles.toLayer(
  Effect.succeed({ remove: () => Effect.void }),
);
