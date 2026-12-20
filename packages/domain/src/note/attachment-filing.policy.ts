import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Project } from "../project/project.aggregate.ts";
import { projectIdOf, spaceOf } from "../project/project.id.ts";
import { FilesAttached } from "./attach-files.command.ts";
import { AttachmentFiles } from "./attachment-files.external.ts";
import { AttachmentDeleted } from "./delete-attachment.command.ts";
import { attachmentKey, pendingKey } from "./upload-storage.ts";

export class AttachmentFiling extends Domain.Policy("AttachmentFiling", {
  from: Project,
  on: [FilesAttached, AttachmentDeleted],
}) {}

export const AttachmentFilingLive = AttachmentFiling.toLayer(
  Effect.gen(function* () {
    const files = yield* AttachmentFiles;
    return Effect.fn(function* ({ source, event }) {
      const space = spaceOf(source.id);
      const project = projectIdOf(source.id);
      if (event._tag === "FilesAttached") {
        for (const { attachmentId } of event.attachments)
          yield* files.move({
            from: pendingKey(space, project, attachmentId),
            to: attachmentKey(space, project, attachmentId),
          });
        return;
      }
      yield* files.remove({
        keys: [
          attachmentKey(space, project, event.attachmentId),
          pendingKey(space, project, event.attachmentId),
        ],
      });
    });
  }),
);
