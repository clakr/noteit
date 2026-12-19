import * as Cloudflare from "@alchemy.run/cloudflare";
import * as SigV4 from "@distilled.cloud/aws4signer";
import { AttachmentFiles } from "@noteit/domain/note/attachment-files.external";
import { PendingPrefix, UploadStorage } from "@noteit/domain/note/upload-storage";
import { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Config from "effect/Config";

/** How long an upload may wait unattached before R2 expires it: a day, well past its URL. */
const PendingUploadLifetimeSeconds = 24 * 60 * 60;

/** The R2 bucket attachments' files are uploaded to. Uploads never attached expire. */
export const Attachments = Cloudflare.R2.Bucket("Attachments", {
  lifecycleRules: [
    {
      id: "expire-pending-uploads",
      prefix: PendingPrefix,
      deleteObjectsTransition: {
        condition: { type: "Age", maxAge: PendingUploadLifetimeSeconds },
      },
    },
  ],
});

/**
 * Runs `effect` in the Worker invocation's runtime. The domain's ports don't
 * name `RuntimeContext`, but every call to them is made while serving a
 * request, where the runtime provides it.
 */
const inRuntime = <A, E>(effect: Effect.Effect<A, E, RuntimeContext>): Effect.Effect<A, E> =>
  Effect.flatMap(Effect.serviceOption(RuntimeContext), (runtime) =>
    Option.match(runtime, {
      onNone: () => Effect.die("Attachment storage was used outside a Worker invocation"),
      onSome: (context) => Effect.provideService(effect, RuntimeContext, context),
    }),
  );

/**
 * Upload storage on R2. Upload URLs are SigV4-presigned against R2's S3 API
 * with the keys of an R2 API token the owner makes for this bucket (ADR 0006),
 * read from the deploy's environment and bound to the Worker as secrets. They
 * sign the content type and length, so R2 refuses a PUT of any other type or
 * size. Files are looked up through the Worker's R2 binding.
 */
export const R2UploadStorage = Layer.effect(
  UploadStorage,
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Attachments);
    const resource = yield* Attachments;
    const bucketName = yield* resource.bucketName;
    const accountId = yield* resource.accountId;
    const accessKeyId = yield* Config.String("R2_ACCESS_KEY_ID");
    const secretAccessKey = yield* Config.Redacted("R2_SECRET_ACCESS_KEY");
    return UploadStorage.of({
      presignUpload: ({ key, contentType, size, expiresInSeconds }) =>
        Effect.gen(function* () {
          const path = key.split("/").map(encodeURIComponent).join("/");
          const url = new URL(
            `https://${yield* accountId}.r2.cloudflarestorage.com/${encodeURIComponent(yield* bucketName)}/${path}`,
          );
          url.searchParams.set("X-Amz-Expires", String(expiresInSeconds));
          const signed = yield* SigV4.sign({
            method: "PUT",
            url: url.toString(),
            headers: { "content-type": contentType, "content-length": String(size) },
            accessKeyId,
            secretAccessKey,
            service: "s3",
            region: "auto",
            signQuery: true,
            allHeaders: true,
          });
          return signed.url;
        }).pipe(Effect.orDie),
      head: (key) =>
        inRuntime(bucket.head(key)).pipe(
          Effect.map((object) =>
            object === null
              ? null
              : { size: object.size, contentType: object.httpMetadata?.contentType ?? null },
          ),
          Effect.orDie,
        ),
      discard: (key) => inRuntime(bucket.delete(key)).pipe(Effect.orDie),
    });
  }),
);

/**
 * Moves and removes attachments' files through the Worker's R2 binding. R2
 * has no rename, so a move copies the object, then deletes the original.
 */
export const R2AttachmentFiles = AttachmentFiles.toLayer(
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Attachments);
    return {
      move: ({ from, to }) =>
        Effect.gen(function* () {
          const object = yield* bucket.get(from);
          if (object === null) return;
          yield* bucket.put(to, object.body, {
            contentLength: object.size,
            ...(object.httpMetadata === undefined ? {} : { httpMetadata: object.httpMetadata }),
          });
          yield* bucket.delete(from);
        }).pipe(Effect.orDie),
      remove: ({ keys }) => bucket.delete([...keys]).pipe(Effect.orDie),
    };
  }),
);
