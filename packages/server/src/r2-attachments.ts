import * as Cloudflare from "@alchemy.run/cloudflare";
import * as SigV4 from "@distilled.cloud/aws4signer";
import { AttachmentFiles } from "@noteit/domain/note/attachment-files.external";
import { UploadStorage } from "@noteit/domain/note/upload-storage";
import { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";

/** The R2 bucket attachments' files are uploaded to. */
export const Attachments = Cloudflare.R2.Bucket("Attachments");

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
 * with credentials Alchemy derives from a bucket-scoped API token, and sign
 * the content type and length, so R2 refuses a PUT of any other type or size.
 * Files are looked up through the Worker's R2 binding.
 */
export const R2UploadStorage = Layer.effect(
  UploadStorage,
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Attachments);
    const credentials = yield* Cloudflare.R2.S3Credentials(Attachments, { access: "write" });
    return UploadStorage.of({
      presignUpload: ({ key, contentType, size, expiresInSeconds }) =>
        Effect.gen(function* () {
          const s3 = yield* inRuntime(credentials);
          const path = key.split("/").map(encodeURIComponent).join("/");
          const url = new URL(
            `${s3.endpoint.replace(/\/+$/, "")}/${encodeURIComponent(s3.bucketName)}/${path}`,
          );
          url.searchParams.set("X-Amz-Expires", String(expiresInSeconds));
          const signed = yield* SigV4.sign({
            method: "PUT",
            url: url.toString(),
            headers: { "content-type": contentType, "content-length": String(size) },
            accessKeyId: s3.accessKeyId,
            secretAccessKey: Redacted.make(s3.secretAccessKey),
            service: "s3",
            region: s3.region,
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
    });
  }),
);

/** Removes attachments' files through the Worker's R2 binding. */
export const R2AttachmentFiles = AttachmentFiles.toLayer(
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Attachments);
    return { remove: ({ key }) => bucket.delete(key).pipe(Effect.orDie) };
  }),
);
