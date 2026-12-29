import { AgentApi } from "@noteit/domain/agent-api.api";
import type { Actor } from "@noteit/domain/current-actor.context";
import { HttpStatus } from "@noteit/domain/http-status";
import { attachmentRefOf } from "@noteit/domain/note/attachment-path";
import { attachmentKey } from "@noteit/domain/note/upload-storage";
import type { RuntimeContext } from "alchemy/RuntimeContext";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as RpcClient from "effect/rpc/RpcClient";
import { ActorHeader, encodeActor } from "./actor-header.ts";

export interface StoredBody {
  readonly body: ReadableStream<Uint8Array>;
  readonly size: number;
}

export class AttachmentBodies extends Context.Service<
  AttachmentBodies,
  {
    readonly open: (key: string) => Effect.Effect<StoredBody | null, never, RuntimeContext>;
  }
>()("noteit/AttachmentBodies") {}

export const memoryAttachmentBodies = (files: ReadonlyMap<string, Uint8Array<ArrayBuffer>>) =>
  Layer.succeed(
    AttachmentBodies,
    AttachmentBodies.of({
      open: (key) =>
        Effect.sync(() => {
          const bytes = files.get(key);
          return bytes === undefined
            ? null
            : { body: new Blob([bytes]).stream(), size: bytes.byteLength };
        }),
    }),
  );

// RFC 5987 leaves ' ( ) * out of attr-char, but encodeURIComponent keeps them.
const encodeRfc5987 = (value: string) =>
  encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

const notFound = () => new Response("Not Found", { status: HttpStatus.NotFound });

export const serveAttachment = Effect.fn("serveAttachment")(function* (
  actor: Actor,
  pathname: string,
) {
  const ref = attachmentRefOf(pathname);
  if (Option.isNone(ref)) return notFound();
  const { spaceId, projectId, taskId, attachmentId } = ref.value;
  if (spaceId !== actor.userId) return notFound();
  const noteit = yield* AgentApi.clientInProcess;
  const files = yield* noteit.TaskContext({ taskId }).pipe(
    RpcClient.withHeaders({ [ActorHeader]: encodeActor(actor) }),
    Effect.map((context) =>
      context.project.projectId === projectId
        ? [
            ...context.notes.flatMap((note) => note.attachments),
            ...context.references.flatMap((reference) => reference.files),
          ]
        : [],
    ),
    Effect.catchTags({
      NoSuchTask: () => Effect.succeed([]),
      ManyTasksMatch: () => Effect.succeed([]),
      Unauthorized: () => Effect.succeed([]),
    }),
    Effect.orDie,
  );
  const attachment = files.find(
    (candidate) => candidate.attachmentId === attachmentId && !candidate.deleted,
  );
  if (attachment === undefined) return notFound();
  const bodies = yield* AttachmentBodies;
  const stored = yield* bodies.open(attachmentKey(spaceId, projectId, attachmentId));
  if (stored === null) return notFound();
  return new Response(stored.body, {
    headers: {
      "content-type": attachment.contentType,
      "content-length": String(stored.size),
      "content-disposition": `inline; filename*=UTF-8''${encodeRfc5987(attachment.fileName)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
