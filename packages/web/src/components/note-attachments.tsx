import { type AttachmentRef, attachmentPath } from "@noteit/domain/note/attachment-path";
import type { AttachmentRecord } from "@noteit/domain/note/note";
import { isImage } from "@noteit/domain/note/upload-rules";

export function NoteAttachments({
  at,
  attachments,
}: {
  at: Omit<AttachmentRef, "attachmentId">;
  attachments: ReadonlyArray<AttachmentRecord>;
}) {
  const shown = attachments.filter((attachment) => !attachment.deleted);
  if (shown.length === 0) return null;
  const images = shown.filter((attachment) => isImage(attachment.contentType));
  const files = shown.filter((attachment) => !isImage(attachment.contentType));
  const pathOf = (attachment: AttachmentRecord) =>
    attachmentPath({ ...at, attachmentId: attachment.attachmentId });
  return (
    <>
      {images.length > 0 && (
        <ul aria-label="Images" className="flex flex-wrap gap-2">
          {images.map((image) => (
            <li key={image.attachmentId}>
              <a
                href={pathOf(image)}
                target="_blank"
                rel="noopener"
                aria-label={`Open ${image.fileName} full size`}
                className="block overflow-hidden rounded-md border bg-muted"
              >
                <img
                  src={pathOf(image)}
                  alt={image.fileName}
                  loading="lazy"
                  className="h-24 w-auto max-w-48 object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul aria-label="Files" className="text-xs text-muted-foreground">
          {files.map((file) => (
            <li key={file.attachmentId}>
              <a
                href={pathOf(file)}
                target="_blank"
                rel="noopener"
                className="underline underline-offset-4 hover:text-foreground"
              >
                {file.fileName}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
