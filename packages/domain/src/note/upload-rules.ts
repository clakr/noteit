import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { AttachmentId } from "./attachment.id.ts";
import { UnsupportedFileType } from "./unsupported-file-type.rejection.ts";
import { UploadTooLarge } from "./upload-too-large.rejection.ts";

/** The largest file an attachment may be: 25 MB. */
export const MaxUploadBytes = 25 * 1024 * 1024;

/** How long an upload URL works for after it is handed out. */
export const UploadUrlLifetime = Duration.minutes(15);

/** The file types an attachment may have: images and PDFs. */
export const AllowedContentTypes = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/pdf",
] as const;

/** A file's size in bytes. */
export const FileSize = Schema.Int.pipe(Schema.check(Schema.isGreaterThan(0))).annotate({
  description: "The file's size in bytes.",
});

/** A file's MIME type, such as image/png. */
export const ContentType = Schema.NonEmptyString.annotate({
  description: `The file's MIME type: one of ${AllowedContentTypes.join(", ")}.`,
});

const isAllowed = (contentType: string): boolean =>
  AllowedContentTypes.some((allowed) => allowed === contentType);

/** Whether a file of this size and type may be an attachment. */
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
