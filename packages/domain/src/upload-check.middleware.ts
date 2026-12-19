import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import { AttachmentId } from "./note/attachment.id.ts";
import { attachmentKey, UploadStorage } from "./note/upload-storage.ts";
import { ProjectId } from "./project/project.id.ts";
import { RejectionRecorder } from "./rejection-recorder.middleware.ts";
import { Session } from "./session.middleware.ts";
import { UploadedFiles } from "./uploaded-files.context.ts";
import { UserId } from "./user/user.id.ts";

/**
 * Looks up the files a write attaches in storage and provides what it found
 * as {@link UploadedFiles}, for the project's `decide` to check.
 */
export class UploadCheck extends RpcMiddleware.Service<UploadCheck, { provides: UploadedFiles }>()(
  "noteit/UploadCheck",
) {}

/** The middleware of every write an agent sends that attaches files. */
export const AttachWriteMiddleware = [Session, UploadCheck, RejectionRecorder] as const;

/** What a write's payload says about the files it attaches. */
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
            .head(attachmentKey(input.spaceId, input.projectId, attachmentId))
            .pipe(
              Effect.map((file) =>
                file === null
                  ? []
                  : [{ attachmentId, size: file.size, contentType: file.contentType ?? "" }],
              ),
            ),
        { concurrency: "unbounded" },
      );
      return yield* Effect.provideService(effect, UploadedFiles, found.flat());
    });
  }),
);
