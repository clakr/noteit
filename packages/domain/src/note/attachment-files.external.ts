import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export class AttachmentFiles extends Domain.ExternalSystem("AttachmentFiles", {
  move: { args: { from: Schema.String, to: Schema.String } },
  remove: { args: { keys: Schema.Array(Schema.String) } },
}) {}

export const noAttachmentFiles = AttachmentFiles.toLayer(
  Effect.succeed({ move: () => Effect.void, remove: () => Effect.void }),
);
