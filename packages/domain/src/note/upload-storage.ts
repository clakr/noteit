import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type { ProjectId } from "../project/project.id.ts";
import type { UserId } from "../user/user.id.ts";
import type { AttachmentId } from "./attachment.id.ts";

/** What storage knows about a stored file. */
export interface StoredFile {
  readonly size: number;
  readonly contentType: string | null;
}

/** An upload a presigned URL allows: one file of exactly this type and size under `key`. */
export interface UploadGrant {
  readonly key: string;
  readonly contentType: string;
  readonly size: number;
  readonly expiresInSeconds: number;
}

/**
 * Where attachments' files are uploaded to. Agents PUT a file straight to a
 * presigned URL, so it never passes through noteit; a write that attaches it
 * then looks it up here.
 */
export class UploadStorage extends Context.Service<
  UploadStorage,
  {
    /** A URL that lets its holder PUT the file the grant describes until it expires. */
    readonly presignUpload: (grant: UploadGrant) => Effect.Effect<string>;
    /** The file stored under `key`, or null when there is none. */
    readonly head: (key: string) => Effect.Effect<StoredFile | null>;
    /** Removes the file stored under `key`, if there is one. */
    readonly discard: (key: string) => Effect.Effect<void>;
  }
>()("noteit/UploadStorage") {}

/** Where an attachment's file is kept once attached: its space, its project and its own id. */
export const attachmentKey = (
  spaceId: UserId,
  projectId: ProjectId,
  attachmentId: AttachmentId,
): string => [spaceId, projectId, attachmentId].join("/");

/** The prefix of files uploaded and not attached yet. Storage expires what stays under it. */
export const PendingPrefix = "pending/";

/** Where an upload waits until it is attached, under {@link PendingPrefix}. */
export const pendingKey = (
  spaceId: UserId,
  projectId: ProjectId,
  attachmentId: AttachmentId,
): string => PendingPrefix + attachmentKey(spaceId, projectId, attachmentId);

/**
 * Upload storage in memory, for tests: it holds `files` by key, and its URLs
 * name the key and what they allow without reaching anything.
 */
export const memoryUploadStorage = (files: Readonly<Record<string, StoredFile>> = {}) =>
  Layer.sync(UploadStorage, () => {
    const stored = new Map(Object.entries(files));
    return memoryUploadStorageOf(stored);
  });

/** Upload storage over `stored`, which a test can read back. */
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
