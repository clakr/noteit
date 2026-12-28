import { type AttachmentRef, attachmentPath } from "@noteit/domain/note/attachment-path";
import type { AttachmentRecord } from "@noteit/domain/note/note";
import { isImage } from "@noteit/domain/note/upload-rules";
import { IconChevronLeft, IconChevronRight, IconExternalLink } from "@tabler/icons-react";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import { type MouseEvent, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function ImageViewer({
  images,
  at,
  pathOf,
  onMove,
}: {
  images: ReadonlyArray<AttachmentRecord>;
  at: number;
  pathOf: (attachment: AttachmentRecord) => string;
  onMove: (index: number) => void;
}) {
  const hasPrevious = at > 0;
  const hasNext = at < images.length - 1;
  const previous = () => {
    if (hasPrevious) onMove(at - 1);
  };
  const next = () => {
    if (hasNext) onMove(at + 1);
  };
  return Option.match(Arr.get(images, at), {
    onNone: () => null,
    onSome: (image) => (
      <DialogContent
        className="max-w-[calc(100vw-2rem)] sm:max-w-fit"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") previous();
          if (event.key === "ArrowRight") next();
        }}
      >
        <DialogHeader className="flex-row items-center gap-2 pe-16">
          <DialogTitle className="truncate">{image.fileName}</DialogTitle>
          <span className="text-muted-foreground tabular-nums">
            {at + 1} / {images.length}
          </span>
          <Tooltip>
            <TooltipTrigger
              render={
                <a
                  href={pathOf(image)}
                  target="_blank"
                  rel="noopener"
                  aria-label="Open original"
                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                />
              }
            >
              <IconExternalLink />
            </TooltipTrigger>
            <TooltipContent>Open original</TooltipContent>
          </Tooltip>
        </DialogHeader>
        <div className="flex items-center gap-2">
          {images.length > 1 && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous image"
              disabled={!hasPrevious}
              onClick={previous}
            >
              <IconChevronLeft />
            </Button>
          )}
          <img
            src={pathOf(image)}
            alt={image.fileName}
            className="mx-auto max-h-[80vh] max-w-[90vw] object-contain"
          />
          {images.length > 1 && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next image"
              disabled={!hasNext}
              onClick={next}
            >
              <IconChevronRight />
            </Button>
          )}
        </div>
      </DialogContent>
    ),
  });
}

export function Attachments({
  at,
  attachments,
}: {
  at: Omit<AttachmentRef, "attachmentId">;
  attachments: ReadonlyArray<AttachmentRecord>;
}) {
  const [viewing, setViewing] = useState<Option.Option<number>>(Option.none());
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
          {images.map((image, index) => (
            <li key={image.attachmentId}>
              <a
                href={pathOf(image)}
                target="_blank"
                rel="noopener"
                aria-label={`View ${image.fileName}`}
                className="block overflow-hidden rounded-md border bg-muted"
                onClick={(event) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  setViewing(Option.some(index));
                }}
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
      <Dialog
        open={Option.isSome(viewing)}
        onOpenChange={(open) => {
          if (!open) setViewing(Option.none());
        }}
      >
        {Option.match(viewing, {
          onNone: () => null,
          onSome: (index) => (
            <ImageViewer
              images={images}
              at={index}
              pathOf={pathOf}
              onMove={(to) => setViewing(Option.some(to))}
            />
          ),
        })}
      </Dialog>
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
