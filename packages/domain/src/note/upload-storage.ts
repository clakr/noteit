import type { RuntimeContext } from "alchemy/RuntimeContext";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type { ProjectId } from "../project/project.id.ts";
import type { UserId } from "../user/user.id.ts";
import type { AttachmentId } from "./attachment.id.ts";

export interface StoredFile {
  readonly size: number;
  readonly contentType: string | null;
}

export interface UploadGrant {
  readonly key: string;
  readonly contentType: string;
  readonly size: number;
  readonly expiresInSeconds: number;
}

export class UploadStorage extends Context.Service<
  UploadStorage,
  {
    readonly presignUpload: (grant: UploadGrant) => Effect.Effect<string, never, RuntimeContext>;
    readonly head: (key: string) => Effect.Effect<StoredFile | null, never, RuntimeContext>;
    readonly discard: (key: string) => Effect.Effect<void, never, RuntimeContext>;
  }
>()("noteit/UploadStorage") {}

export const attachmentKey = (
  spaceId: UserId,
  projectId: ProjectId,
  attachmentId: AttachmentId,
): string => [spaceId, projectId, attachmentId].join("/");

export const PendingPrefix = "pending/";

export const pendingKey = (
  spaceId: UserId,
  projectId: ProjectId,
  attachmentId: AttachmentId,
): string => PendingPrefix + attachmentKey(spaceId, projectId, attachmentId);

export const memoryUploadStorage = (files: Readonly<Record<string, StoredFile>> = {}) =>
  Layer.sync(UploadStorage, () => {
    const stored = new Map(Object.entries(files));
    return memoryUploadStorageOf(stored);
  });

export const memoryUploadStorageOf = (stored: Map<string, StoredFile>) =>
  UploadStorage.of({
    presignUpload: ({ key, contentType, size, expiresInSeconds }) =>
      Effect.succeed(
        `memory://${key}?type=${encodeURIComponent(contentType)}&size=${size}&expires=${expiresInSeconds}`,
      ),
    head: (key) => Effect.succeed(stored.get(key) ?? null),
    discard: (key) =>
      Effect.sync(() => {
        stored.delete(key);
      }),
  });
