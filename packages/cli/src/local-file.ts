import { basename, extname } from "node:path";
import type { AttachmentId } from "@noteit/domain/note/attachment.id";
import { UnsupportedFileType } from "@noteit/domain/note/unsupported-file-type.rejection";
import { AllowedContentTypes, checkUpload } from "@noteit/domain/note/upload-rules";
import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Mime from "effect/http/Mime";
import * as Option from "effect/Option";

type AllowedContentType = (typeof AllowedContentTypes)[number];

interface Signature {
  readonly contentType: AllowedContentType;
  readonly parts: ReadonlyArray<readonly [offset: number, bytes: ReadonlyArray<number>]>;
}

const ascii = (text: string): ReadonlyArray<number> => Array.from(text, (c) => c.charCodeAt(0));

const Signatures: ReadonlyArray<Signature> = [
  { contentType: "image/png", parts: [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]] },
  { contentType: "image/jpeg", parts: [[0, [0xff, 0xd8, 0xff]]] },
  { contentType: "image/gif", parts: [[0, ascii("GIF87a")]] },
  { contentType: "image/gif", parts: [[0, ascii("GIF89a")]] },
  {
    contentType: "image/webp",
    parts: [
      [0, ascii("RIFF")],
      [8, ascii("WEBP")],
    ],
  },
  { contentType: "application/pdf", parts: [[0, ascii("%PDF-")]] },
];

export const HeadBytes = 12;

export const sniffContentType = (head: Uint8Array): Option.Option<AllowedContentType> =>
  Option.fromUndefinedOr(
    Signatures.find(({ parts }) =>
      parts.every(([offset, bytes]) => bytes.every((byte, i) => head[offset + i] === byte)),
    ),
  ).pipe(Option.map(({ contentType }) => contentType));

export const UnknownContentType = "application/octet-stream";

export const contentTypeOfName = (fileName: string): string => {
  const extension = extname(fileName);
  return extension === ""
    ? UnknownContentType
    : Option.getOrElse(Mime.getType(extension), () => UnknownContentType);
};

export interface LocalFile {
  readonly path: string;
  readonly fileName: string;
  readonly size: number;
  readonly sniffed: Option.Option<AllowedContentType>;
}

export const contentTypeOf = (file: LocalFile): string =>
  Option.getOrElse(file.sniffed, () => contentTypeOfName(file.fileName));

export const inspectFile = Effect.fnUntraced(function* (path: string) {
  const fs = yield* FileSystem.FileSystem;
  const info = yield* fs.stat(path);
  const head = yield* fs.open(path).pipe(
    Effect.flatMap((file) => file.readAlloc(HeadBytes)),
    Effect.scoped,
  );
  const file: LocalFile = {
    path,
    fileName: basename(path),
    size: Number(ByteSize.toBigInt(info.size)),
    sniffed: Option.flatMap(head, sniffContentType),
  };
  return file;
});

export const checkFile = Effect.fnUntraced(function* (attachmentId: AttachmentId, file: LocalFile) {
  const contentType = contentTypeOf(file);
  yield* checkUpload({ attachmentId, size: file.size, contentType });
  if (Option.isNone(file.sniffed))
    return yield* new UnsupportedFileType({
      attachmentId,
      contentType,
      allowedTypes: AllowedContentTypes,
    });
});
