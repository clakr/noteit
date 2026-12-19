import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Project } from "../project/project.aggregate.ts";
import { projectIdOf, spaceOf } from "../project/project.id.ts";
import { AttachmentFiles } from "./attachment-files.external.ts";
import { AttachmentDeleted } from "./delete-attachment.command.ts";
import { attachmentKey } from "./upload-storage.ts";

/**
 * Whenever an attachment is deleted, removes its file. The note keeps the
 * attachment's record. Removing a file twice is harmless, so a redelivery is too.
 */
export class AttachmentRemoval extends Domain.Policy("AttachmentRemoval", {
  from: Project,
  on: [AttachmentDeleted],
}) {}

export const AttachmentRemovalLive = AttachmentRemoval.toLayer(
  Effect.gen(function* () {
    const files = yield* AttachmentFiles;
    return Effect.fn(function* ({ source, event }) {
      yield* files.remove({
        key: attachmentKey(spaceOf(source.id), projectIdOf(source.id), event.attachmentId),
      });
    });
  }),
);
