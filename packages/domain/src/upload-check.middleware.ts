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
import { Session } from "./session.middleware.ts";
import { UploadedFiles } from "./uploaded-files.context.ts";
import { UserId } from "./user/user.id.ts";

/**
 * Looks up the files a write attaches among the pending uploads and provides
 * what it found as {@link UploadedFiles}, for the project's `decide` to check.
 * When `decide` refuses a file for its size or type, the upload is discarded
 * at once, so it never waits for storage to expire it.
 */
export class UploadCheck extends RpcMiddleware.Service<UploadCheck, { provides: UploadedFiles }>()(
  "noteit/UploadCheck",
) {}

/** The middleware of every write an agent sends that attaches files. */
export const AttachWriteMiddleware = [Session, UploadCheck, RejectionRecorder] as const;

/** What a write's payload says about the files it attaches. */
/** A refusal that means the uploaded file can never be attached. */
const Unattachable = Schema.Union([UploadTooLarge, UnsupportedFileType]);

const AttachPayload = Schema.Struct({
  input: Schema.Struct({
    spaceId: UserId,
    projectId: ProjectId,
    attachments: Schema.optionalKey(Schema.Array(Schema.Struct({ attachmentId: AttachmentId }))),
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
      const ids = [...new Set((input.attachments ?? []).map((a) => a.attachmentId))];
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
            ? storage.discard(pendingKey(input.spaceId, input.projectId, error.attachmentId)).pipe(
                // Best effort: storage expires a pending upload anyway.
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
