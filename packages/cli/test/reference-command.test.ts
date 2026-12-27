import { describe, expect, it } from "@effect/vitest";
import { AllowedContentTypes, MaxUploadBytes } from "@noteit/domain/note/upload-rules";
import * as Command from "effect/cli/Command";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { referenceCommand } from "../src/reference-command.ts";
import { actor } from "./world.ts";
import { reference1, reference2, task1, website } from "./fixtures.ts";
import {
  api,
  captured,
  common,
  firstUuid,
  harness,
  pdf,
  png,
  secondUuid,
  setUpTask,
} from "./upload-harness.ts";

const reference = (args: ReadonlyArray<string>) =>
  captured(Command.runWith(referenceCommand, { version: "0.0.0" })(args));

const references = api("TaskContext", { taskId: task1 }).pipe(
  Effect.map((context) => context.references),
);

const expectedFiles = [
  { fileName: "shot.png", contentType: "image/png", size: png.length },
  { fileName: "quote.pdf", contentType: "application/pdf", size: pdf.length },
];

const titled = ["--title", "Printer's quote"];

describe("noteit reference", () => {
  it.effect("uploads a PNG and a PDF and adds a reference with its title, link and body", () => {
    const { presigned, puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUpTask;
      const run = yield* reference([
        ...common,
        ...titled,
        "--url",
        "https://printer.example/quotes/42",
        "--body",
        "Total: 1,200",
        "--file",
        files.png,
        "--file",
        files.pdf,
        "--reference-id",
        reference1,
      ]);
      expect(run.exit, run.stderr.join("\n")).toEqual(Exit.void);
      const ids = [firstUuid, secondUuid];
      expect(JSON.parse(run.stdout.join("\n"))).toMatchObject({
        reply: null,
        stream: `Project/u-ana/${website}`,
        referenceId: reference1,
        files: expectedFiles.map((file, i) => ({ attachmentId: ids[i], ...file })),
      });
      expect(run.stdout.join("\n")).not.toContain("memory://");
      expect(presigned).toEqual(ids.map((id) => `pending/${actor.userId}/${website}/${id}`));
      expect(puts.map((put) => put.headers)).toEqual([
        { "content-type": "image/png", "content-length": String(png.length) },
        { "content-type": "application/pdf", "content-length": String(pdf.length) },
      ]);
      expect(yield* references).toEqual([
        {
          referenceId: reference1,
          title: "Printer's quote",
          url: "https://printer.example/quotes/42",
          body: "Total: 1,200",
          files: expectedFiles.map((file, i) => ({
            attachmentId: ids[i],
            ...file,
            deleted: false,
          })),
          late: false,
          removed: false,
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("generates the reference's id when --reference-id is left out", () => {
    const { layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUpTask;
      const run = yield* reference([...common, ...titled, "--file", files.png]);
      expect(run.exit, run.stderr.join("\n")).toEqual(Exit.void);
      const out = JSON.parse(run.stdout.join("\n"));
      expect(out.referenceId).toBe(firstUuid);
      expect(out.files.map((file: { attachmentId: string }) => file.attachmentId)).toEqual([
        secondUuid,
      ]);
      expect((yield* references).map((r: { referenceId: string }) => r.referenceId)).toEqual([
        firstUuid,
      ]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("refuses a file of the wrong type before any upload, as the server would", () => {
    const { presigned, puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUpTask;
      const run = yield* reference([
        ...common,
        ...titled,
        "--file",
        files.png,
        "--file",
        files.text,
      ]);
      expect(run.exit._tag).toBe("Failure");
      expect(run.stdout).toEqual([]);
      expect(JSON.parse(run.stderr.join("\n"))).toEqual({
        _tag: "UnsupportedFileType",
        attachmentId: expect.any(String),
        contentType: "application/octet-stream",
        allowedTypes: AllowedContentTypes,
      });
      expect(presigned).toEqual([]);
      expect(puts).toEqual([]);
      expect(yield* references).toEqual([]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("refuses a file that is too large before any upload, as the server would", () => {
    const { presigned, puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUpTask;
      const run = yield* reference([...common, ...titled, "--file", files.big]);
      expect(run.exit._tag).toBe("Failure");
      expect(JSON.parse(run.stderr.join("\n"))).toEqual({
        _tag: "UploadTooLarge",
        attachmentId: expect.any(String),
        size: MaxUploadBytes + 1,
        maxSize: MaxUploadBytes,
      });
      expect(presigned).toEqual([]);
      expect(puts).toEqual([]);
      expect(yield* references).toEqual([]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("fails without the URL when storage refuses the upload, and writes nothing", () => {
    const { layer } = harness({ putStatus: 403 });
    return Effect.gen(function* () {
      const files = yield* setUpTask;
      const run = yield* reference([...common, ...titled, "--file", files.png]);
      expect(run.exit._tag).toBe("Failure");
      const shown = [...run.stdout, ...run.stderr, String(run.exit)].join("\n");
      expect(shown).toContain("status 403");
      expect(shown).not.toContain("memory://");
      expect(yield* references).toEqual([]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("passes the server's rejection through, such as a reference id already used", () => {
    const { layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUpTask;
      const first = yield* reference([
        ...common,
        ...titled,
        "--file",
        files.png,
        "--reference-id",
        reference2,
      ]);
      expect(first.exit, first.stderr.join("\n")).toEqual(Exit.void);
      const again = yield* reference([
        ...common,
        ...titled,
        "--file",
        files.pdf,
        "--reference-id",
        reference2,
      ]);
      expect(again.exit._tag).toBe("Failure");
      expect(again.stdout).toEqual([]);
      expect(JSON.parse(again.stderr.join("\n"))).toEqual({
        _tag: "ReferenceAlreadyExists",
        referenceId: reference2,
      });
      expect((yield* references).map((r: { referenceId: string }) => r.referenceId)).toEqual([
        reference2,
      ]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });
});
