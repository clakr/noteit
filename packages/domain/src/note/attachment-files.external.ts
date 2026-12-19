import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** The stored files of attachments, as far as the model changes them. */
export class AttachmentFiles extends Domain.ExternalSystem("AttachmentFiles", {
  /**
   * Moves the file at `from` to `to`. Succeeds without a change when there is
   * nothing at `from`, as when it was moved already.
   */
  move: { args: { from: Schema.String, to: Schema.String } },
  /** Removes the files stored under `keys`. Removing one that isn't there succeeds. */
  remove: { args: { keys: Schema.Array(Schema.String) } },
}) {}

/** Attachment files that are never stored, for tests: every move and removal succeeds. */
export const noAttachmentFiles = AttachmentFiles.toLayer(
  Effect.succeed({ move: () => Effect.void, remove: () => Effect.void }),
);
