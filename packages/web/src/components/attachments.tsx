import { type AttachmentRef, attachmentPath } from "@noteit/domain/note/attachment-path";
import type { AttachmentRecord } from "@noteit/domain/note/note";
import { isImage } from "@noteit/domain/note/upload-rules";
import { IconChevronLeft, IconChevronRight, IconExternalLink, IconX } from "@tabler/icons-react";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import { type MouseEvent, type ReactNode, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

interface Viewing {
  readonly images: ReadonlyArray<AttachmentRecord>;
  readonly index: number;
  readonly image: AttachmentRecord;
  readonly moveTo: (index: number) => void;
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="shrink-0"
    >
      {children}
    </Button>
  );
}

function ImageViewer({
  viewing: { images, index, image, moveTo },
  pathOf,
}: {
  viewing: Viewing;
  pathOf: (attachment: AttachmentRecord) => string;
}) {
  const hasPrevious = index > 0;
  const hasNext = index < images.length - 1;
  const previous = () => {
    if (hasPrevious) moveTo(index - 1);
  };
  const next = () => {
    if (hasNext) moveTo(index + 1);
  };
  return (
    <DialogContent
      initialFocus="content"
      showCloseButton={false}
      className="w-max max-w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-2rem)]"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") previous();
        if (event.key === "ArrowRight") next();
      }}
    >
      <DialogHeader className="min-w-0 flex-row items-center gap-1 border-b py-2 ps-4 pe-2">
        <DialogTitle className="min-w-0 flex-1 truncate">{image.fileName}</DialogTitle>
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
        <DialogClose render={<Button variant="ghost" size="icon-sm" />}>
          <IconX />
          <span className="sr-only">Close</span>
        </DialogClose>
      </DialogHeader>
      <div className="flex min-w-0 items-center gap-2 bg-muted/40 p-2">
        {images.length > 1 && (
          <StepButton label="Previous image" disabled={!hasPrevious} onClick={previous}>
            <IconChevronLeft />
          </StepButton>
        )}
        <img
          src={pathOf(image)}
          alt={image.fileName}
          className="mx-auto max-h-[80vh] max-w-[90vw] min-w-0 object-contain"
        />
        {images.length > 1 && (
          <StepButton label="Next image" disabled={!hasNext} onClick={next}>
            <IconChevronRight />
          </StepButton>
        )}
      </div>
      {images.length > 1 && (
        <p
          aria-live="polite"
          className="border-t py-2 text-center text-muted-foreground tabular-nums"
        >
          <span aria-hidden>
            {index + 1} / {images.length}
          </span>
          <span className="sr-only">
            Image {index + 1} of {images.length}
          </span>
        </p>
      )}
    </DialogContent>
  );
}

export function Attachments({
  at,
  attachments,
}: {
  at: Omit<AttachmentRef, "attachmentId">;
  attachments: ReadonlyArray<AttachmentRecord>;
}) {
  const [cursor, setCursor] = useState<Option.Option<{ index: number; open: boolean }>>(
    Option.none(),
  );
  const shown = attachments.filter((attachment) => !attachment.deleted);
  if (shown.length === 0) return null;
  const images = shown.filter((attachment) => isImage(attachment.contentType));
  const files = shown.filter((attachment) => !isImage(attachment.contentType));
  const pathOf = (attachment: AttachmentRecord) =>
    attachmentPath({ ...at, attachmentId: attachment.attachmentId });
  const viewing = Option.flatMap(cursor, ({ index }) =>
    Option.map(Arr.get(images, index), (image): Viewing => ({
      images,
      index,
      image,
      moveTo: (to) => setCursor(Option.some({ index: to, open: true })),
    })),
  );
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
                  setCursor(Option.some({ index, open: true }));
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
        open={Option.isSome(viewing) && Option.exists(cursor, ({ open }) => open)}
        onOpenChange={(open) => {
          if (!open) setCursor(Option.map(cursor, (current) => ({ ...current, open: false })));
        }}
        onOpenChangeComplete={(open) => {
          if (!open) setCursor(Option.none());
        }}
      >
        {Option.match(viewing, {
          onNone: () => null,
          onSome: (current) => <ImageViewer viewing={current} pathOf={pathOf} />,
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
