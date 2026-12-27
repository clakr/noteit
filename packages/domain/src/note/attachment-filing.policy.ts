import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Match from "effect/Match";
import { Project } from "../project/project.aggregate.ts";
import { projectIdOf, spaceOf } from "../project/project.id.ts";
import { ReferenceAdded } from "../reference/add-reference.command.ts";
import { ReferenceRemoved } from "../reference/remove-reference.command.ts";
import { FilesAttached } from "./attach-files.command.ts";
import type { AttachmentId } from "./attachment.id.ts";
import { AttachmentFiles } from "./attachment-files.external.ts";
import { AttachmentDeleted } from "./delete-attachment.command.ts";
import { attachmentKey, pendingKey } from "./upload-storage.ts";

export class AttachmentFiling extends Domain.Policy("AttachmentFiling", {
  from: Project,
  on: [FilesAttached, AttachmentDeleted, ReferenceAdded, ReferenceRemoved],
}) {}

export const AttachmentFilingLive = AttachmentFiling.toLayer(
  Effect.gen(function* () {
    const files = yield* AttachmentFiles;
    return Effect.fn(function* ({ source, event }) {
      const space = spaceOf(source.id);
      const project = projectIdOf(source.id);
      const moveOutOfPending = (attachmentId: AttachmentId) =>
        files.move({
          from: pendingKey(space, project, attachmentId),
          to: attachmentKey(space, project, attachmentId),
        });
      const bothKeys = (attachmentId: AttachmentId) => [
        attachmentKey(space, project, attachmentId),
        pendingKey(space, project, attachmentId),
      ];
      const moveAll = (attached: ReadonlyArray<{ readonly attachmentId: AttachmentId }>) =>
        Effect.forEach(attached, ({ attachmentId }) => moveOutOfPending(attachmentId), {
          discard: true,
        });
      const removeAll = (attachmentIds: ReadonlyArray<AttachmentId>) =>
        attachmentIds.length === 0
          ? Effect.void
          : files.remove({ keys: attachmentIds.flatMap(bothKeys) });
      yield* Match.valueTags(event, {
        FilesAttached: ({ attachments }) => moveAll(attachments),
        ReferenceAdded: ({ files }) => moveAll(files),
        AttachmentDeleted: ({ attachmentId }) => removeAll([attachmentId]),
        ReferenceRemoved: ({ attachmentIds }) => removeAll(attachmentIds),
      });
    });
  }),
);
