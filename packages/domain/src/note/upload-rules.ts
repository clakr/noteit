import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { AttachmentId } from "./attachment.id.ts";
import { UnsupportedFileType } from "./unsupported-file-type.rejection.ts";
import { UploadTooLarge } from "./upload-too-large.rejection.ts";

export const MaxUploadBytes = 25 * 1024 * 1024;

export const UploadUrlLifetime = Duration.minutes(15);

export const ImageContentTypes = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export const AllowedContentTypes = [...ImageContentTypes, "application/pdf"] as const;

export const isImage = (contentType: string): boolean =>
  ImageContentTypes.some((image) => image === contentType);

export const FileSize = Schema.Int.pipe(Schema.check(Schema.isGreaterThan(0))).annotate({
  description: "The file's size in bytes.",
});

export const ContentType = Schema.NonEmptyString.annotate({
  description: `The file's MIME type: one of ${AllowedContentTypes.join(", ")}.`,
});

const isAllowed = (contentType: string): boolean =>
  AllowedContentTypes.some((allowed) => allowed === contentType);

export const checkUpload = Effect.fnUntraced(function* (file: {
  readonly attachmentId: AttachmentId;
  readonly size: number;
  readonly contentType: string;
}) {
  if (file.size > MaxUploadBytes)
    return yield* new UploadTooLarge({
      attachmentId: file.attachmentId,
      size: file.size,
      maxSize: MaxUploadBytes,
    });
  if (!isAllowed(file.contentType))
    return yield* new UnsupportedFileType({
      attachmentId: file.attachmentId,
      contentType: file.contentType,
      allowedTypes: AllowedContentTypes,
    });
});
