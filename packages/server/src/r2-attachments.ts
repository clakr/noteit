import * as Cloudflare from "@alchemy.run/cloudflare";
import * as SigV4 from "@distilled.cloud/aws4signer";
import { AttachmentFiles } from "@noteit/domain/note/attachment-files.external";
import { PendingPrefix, UploadStorage } from "@noteit/domain/note/upload-storage";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Config from "effect/Config";
import type * as Redacted from "effect/Redacted";
import {
  generateSigningKey,
  isLocalBucket,
  localUploadsOn,
  LocalUploads,
} from "./local-uploads.ts";
import { AttachmentBodies } from "./attachment-route.ts";

const PendingUploadLifetimeSeconds = 24 * 60 * 60;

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

export const uploadStorageOn = (options: {
  readonly bucket: Pick<Cloudflare.R2.ReadWriteBucketClient, "head" | "delete">;
  readonly bucketName: Effect.Effect<string>;
  readonly accountId: Effect.Effect<string>;
  readonly accessKeyId: string;
  readonly secretAccessKey: Redacted.Redacted;
  readonly localUploads: LocalUploads["Service"];
}) =>
  UploadStorage.of({
    presignUpload: (grant) =>
      Effect.gen(function* () {
        const bucketName = yield* options.bucketName;
        if (isLocalBucket(bucketName)) return yield* options.localUploads.sign(grant);
        const { key, contentType, size, expiresInSeconds } = grant;
        const path = key.split("/").map(encodeURIComponent).join("/");
        const url = new URL(
          `https://${yield* options.accountId}.r2.cloudflarestorage.com/${encodeURIComponent(bucketName)}/${path}`,
        );
        url.searchParams.set("X-Amz-Expires", String(expiresInSeconds));
        const signed = yield* SigV4.sign({
          method: "PUT",
          url: url.toString(),
          headers: { "content-type": contentType, "content-length": String(size) },
          accessKeyId: options.accessKeyId,
          secretAccessKey: options.secretAccessKey,
          service: "s3",
          region: "auto",
          signQuery: true,
          allHeaders: true,
        });
        return signed.url;
      }).pipe(Effect.orDie),
    head: (key) =>
      options.bucket.head(key).pipe(
        Effect.map((object) =>
          object === null
            ? null
            : { size: object.size, contentType: object.httpMetadata?.contentType ?? null },
        ),
        Effect.orDie,
      ),
    discard: (key) => options.bucket.delete(key).pipe(Effect.orDie),
  });

export const R2LocalUploads = Layer.effect(
  LocalUploads,
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Attachments);
    const bucketName = yield* (yield* Attachments).bucketName;
    const uploads = localUploadsOn({
      signingKey: yield* generateSigningKey,
      origin: yield* Cloudflare.Workers.URL,
      bucket,
    });
    return LocalUploads.of({
      sign: uploads.sign,
      receive: (request) =>
        Effect.gen(function* () {
          if (!isLocalBucket(yield* bucketName)) return new Response(null, { status: 404 });
          return yield* uploads.receive(request);
        }),
    });
  }),
);

export const R2UploadStorage = Layer.effect(
  UploadStorage,
  Effect.gen(function* () {
    const resource = yield* Attachments;
    return uploadStorageOn({
      bucket: yield* Cloudflare.R2.ReadWriteBucket(Attachments),
      bucketName: yield* resource.bucketName,
      accountId: yield* resource.accountId,
      accessKeyId: yield* Config.String("R2_ACCESS_KEY_ID"),
      secretAccessKey: yield* Config.Redacted("R2_SECRET_ACCESS_KEY"),
      localUploads: yield* LocalUploads,
    });
  }),
);

export const attachmentFilesOn = (
  bucket: Pick<Cloudflare.R2.ReadWriteBucketClient, "get" | "put" | "delete">,
) => ({
  move: ({ from, to }: { readonly from: string; readonly to: string }) =>
    Effect.gen(function* () {
      const object = yield* bucket.get(from);
      if (object === null) return;
      yield* bucket.put(to, object.body, {
        contentLength: object.size,
        ...(object.httpMetadata === undefined ? {} : { httpMetadata: object.httpMetadata }),
      });
      yield* bucket.delete(from);
    }).pipe(Effect.orDie),
  remove: ({ keys }: { readonly keys: ReadonlyArray<string> }) =>
    bucket.delete([...keys]).pipe(Effect.orDie),
});

export const R2AttachmentFiles = AttachmentFiles.toLayer(
  Effect.map(Cloudflare.R2.ReadWriteBucket(Attachments), attachmentFilesOn),
);

export const R2AttachmentBodies = Layer.effect(
  AttachmentBodies,
  Effect.map(Cloudflare.R2.ReadWriteBucket(Attachments), (bucket) =>
    AttachmentBodies.of({
      open: (key) =>
        bucket.get(key).pipe(
          Effect.map((object) =>
            object === null || object.readable === undefined
              ? null
              : { body: object.readable, size: object.size },
          ),
          Effect.orDie,
        ),
    }),
  ),
);
