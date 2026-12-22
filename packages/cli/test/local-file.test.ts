import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { AttachmentId } from "@noteit/domain/note/attachment.id";
import { AllowedContentTypes, MaxUploadBytes } from "@noteit/domain/note/upload-rules";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { checkFile, inspectFile, sniffContentType } from "../src/local-file.ts";

const bytes = (...parts: ReadonlyArray<string | ReadonlyArray<number>>) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === "string" ? Array.from(part, (c) => c.charCodeAt(0)) : [...part],
    ),
  );

const png = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "rest of the image");
const pdf = bytes("%PDF-1.7\n");
const text = bytes("just some notes\n");

const attachmentId = Schema.decodeSync(AttachmentId)("a-1");

describe("sniffContentType", () => {
  it.each([
    ["image/png", png],
    ["image/jpeg", bytes([0xff, 0xd8, 0xff, 0xe0])],
    ["image/gif", bytes("GIF87a")],
    ["image/gif", bytes("GIF89a")],
    ["image/webp", bytes("RIFF", [0x24, 0, 0, 0], "WEBPVP8 ")],
    ["application/pdf", pdf],
  ])("recognises %s", (contentType, head) => {
    expect(sniffContentType(head)).toEqual(Option.some(contentType));
  });

  it.each([
    ["text", text],
    ["a RIFF that isn't WEBP", bytes("RIFF", [0x24, 0, 0, 0], "WAVEfmt ")],
    ["a truncated PNG", bytes([0x89, 0x50, 0x4e])],
    ["an empty file", new Uint8Array()],
  ])("recognises nothing in %s", (_, head) => {
    expect(sniffContentType(head)).toEqual(Option.none());
  });
});

const checked = (name: string, content: Uint8Array, size?: number) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const dir = yield* fs.makeTempDirectoryScoped();
    const path = `${dir}/${name}`;
    yield* fs.writeFile(path, content);
    if (size !== undefined) yield* fs.truncate(path, size);
    const file = yield* inspectFile(path);
    return yield* checkFile(attachmentId, file).pipe(
      Effect.as(file),
      Effect.catchTag(["UploadTooLarge", "UnsupportedFileType"], (rejection) =>
        Effect.succeed({ ...rejection }),
      ),
    );
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer));

describe("checkFile", () => {
  it.effect("passes a PNG, with its basename and size", () =>
    Effect.gen(function* () {
      expect(yield* checked("shot.png", png)).toMatchObject({
        fileName: "shot.png",
        size: png.length,
        sniffed: Option.some("image/png"),
      });
    }),
  );

  it.effect("goes by the contents, not the name", () =>
    Effect.gen(function* () {
      expect(yield* checked("scan.png", pdf)).toMatchObject({
        sniffed: Option.some("application/pdf"),
      });
    }),
  );

  it.effect("refuses a file over the limit as UploadTooLarge", () =>
    Effect.gen(function* () {
      expect(yield* checked("big.png", png, MaxUploadBytes + 1)).toEqual({
        _tag: "UploadTooLarge",
        attachmentId: "a-1",
        size: MaxUploadBytes + 1,
        maxSize: MaxUploadBytes,
      });
    }),
  );

  it.effect("refuses a file of another type, under its extension's type", () =>
    Effect.gen(function* () {
      expect(yield* checked("notes.txt", text)).toEqual({
        _tag: "UnsupportedFileType",
        attachmentId: "a-1",
        contentType: "text/plain",
        allowedTypes: AllowedContentTypes,
      });
    }),
  );

  it.effect("refuses a renamed non-image", () =>
    Effect.gen(function* () {
      expect(yield* checked("notes.png", text)).toEqual({
        _tag: "UnsupportedFileType",
        attachmentId: "a-1",
        contentType: "image/png",
        allowedTypes: AllowedContentTypes,
      });
    }),
  );

  it.effect("refuses a file with no extension as application/octet-stream", () =>
    Effect.gen(function* () {
      expect(yield* checked("notes", text)).toEqual({
        _tag: "UnsupportedFileType",
        attachmentId: "a-1",
        contentType: "application/octet-stream",
        allowedTypes: AllowedContentTypes,
      });
    }),
  );
});
