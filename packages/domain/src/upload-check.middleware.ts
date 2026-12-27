import type { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import { AttachmentId } from "./note/attachment.id.ts";
import { UnsupportedFileType } from "./note/unsupported-file-type.rejection.ts";
import { pendingKey, UploadStorage } from "./note/upload-storage.ts";
import { UploadTooLarge } from "./note/upload-too-large.rejection.ts";
import { ProjectId } from "./project/project.id.ts";
import { RejectionRecorder } from "./rejection-recorder.middleware.ts";
import { HarnessSessionLookup } from "./harness-session.middleware.ts";
import { Session } from "./session.middleware.ts";
import { SourceLookup } from "./source-lookup.middleware.ts";
import { UploadedFiles } from "./uploaded-files.context.ts";
import { UserId } from "./user/user.id.ts";

export class UploadCheck extends RpcMiddleware.Service<
  UploadCheck,
  { provides: UploadedFiles; requires: RuntimeContext }
>()("noteit/UploadCheck") {}

export const AttachWriteMiddleware = [
  Session,
  HarnessSessionLookup,
  SourceLookup,
  UploadCheck,
  RejectionRecorder,
] as const;

const Unattachable = Schema.Union([UploadTooLarge, UnsupportedFileType]);

const UploadsToCheck = Schema.optionalKey(
  Schema.Array(Schema.Struct({ attachmentId: AttachmentId })),
);

const AttachPayload = Schema.Struct({
  input: Schema.Struct({
    spaceId: UserId,
    projectId: ProjectId,
    attachments: UploadsToCheck,
    files: UploadsToCheck,
  }),
});

export const UploadCheckLive = Layer.effect(
  UploadCheck,
  Effect.gen(function* () {
    const storage = yield* UploadStorage;
    return Effect.fn(function* (effect, { payload }) {
      const { input } = yield* Schema.decodeUnknownEffect(AttachPayload)(payload).pipe(
        Effect.orDie,
      );
      const ids = [
        ...new Set(
          [...(input.attachments ?? []), ...(input.files ?? [])].map((a) => a.attachmentId),
        ),
      ];
      const found = yield* Effect.forEach(
        ids,
        (attachmentId) =>
          storage
            .head(pendingKey(input.spaceId, input.projectId, attachmentId))
            .pipe(
              Effect.map((file) =>
                file === null
                  ? []
                  : [{ attachmentId, size: file.size, contentType: file.contentType ?? "" }],
              ),
            ),
        { concurrency: "unbounded" },
      );
      return yield* Effect.provideService(effect, UploadedFiles, found.flat()).pipe(
        Effect.tapError((error) =>
          Schema.is(Unattachable)(error)
            ? storage
                .discard(pendingKey(input.spaceId, input.projectId, error.attachmentId))
                .pipe(
                  Effect.catchCause((cause) =>
                    Effect.logWarning("Could not discard a refused upload", cause),
                  ),
                )
            : Effect.void,
        ),
      );
    });
  }),
);
