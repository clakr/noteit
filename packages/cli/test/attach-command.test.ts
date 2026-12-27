import { describe, expect, it } from "@effect/vitest";
import { AllowedContentTypes, MaxUploadBytes } from "@noteit/domain/note/upload-rules";
import * as Command from "effect/cli/Command";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { attachCommand } from "../src/attach-command.ts";
import { actor } from "./world.ts";
import { note1, note2, task1, website } from "./fixtures.ts";
import {
  api,
  at,
  captured,
  common,
  firstUuid,
  harness,
  pdf,
  png,
  secondUuid,
  setUpTask,
  source,
} from "./upload-harness.ts";

const attach = (args: ReadonlyArray<string>) =>
  captured(Command.runWith(attachCommand, { version: "0.0.0" })(args));

const setUp = setUpTask.pipe(
  Effect.tap(() =>
    api("AddNote", { ...at, taskId: task1, noteId: note1, body: "Shipped", source }),
  ),
);

const notes = api("TaskNotes", { ...at, taskId: task1 });

const expectedAttachments = [
  { fileName: "shot.png", contentType: "image/png", size: png.length },
  { fileName: "quote.pdf", contentType: "application/pdf", size: pdf.length },
];

describe("noteit attach", () => {
  it.effect("uploads a PNG and a PDF and attaches them to a new note", () => {
    const { presigned, puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([
        ...common,
        "--file",
        files.png,
        "--file",
        files.pdf,
        "--body",
        "Evidence",
        "--new-note-id",
        note2,
      ]);
      expect(run.exit, run.stderr.join("\n")).toEqual(Exit.void);
      const out = JSON.parse(run.stdout.join("\n"));
      expect(out).toMatchObject({
        noteId: note2,
        attachments: expectedAttachments,
        reply: null,
        stream: `Project/u-ana/${website}`,
      });
      expect(run.stdout.join("\n")).not.toContain("memory://");
      const ids = [firstUuid, secondUuid];
      expect(presigned).toEqual(ids.map((id) => `pending/${actor.userId}/${website}/${id}`));
      expect(puts).toEqual([
        {
          key: presigned[0],
          headers: { "content-type": "image/png", "content-length": String(png.length) },
        },
        {
          key: presigned[1],
          headers: { "content-type": "application/pdf", "content-length": String(pdf.length) },
        },
      ]);
      expect((yield* notes).notes).toMatchObject([
        { noteId: note1, attachments: [] },
        {
          noteId: note2,
          body: "Evidence",
          attachments: expectedAttachments.map((a, i) => ({
            ...a,
            attachmentId: ids[i],
            deleted: false,
          })),
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("generates the new note's id when --new-note-id is left out", () => {
    const { layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([...common, "--file", files.png, "--body", "Evidence"]);
      expect(run.exit, run.stderr.join("\n")).toEqual(Exit.void);
      const { noteId } = JSON.parse(run.stdout.join("\n"));
      expect(noteId).toBe(firstUuid);
      expect((yield* notes).notes.map((n: { noteId: string }) => n.noteId)).toEqual([
        note1,
        noteId,
      ]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("uploads a PNG and a PDF and attaches them to an existing note", () => {
    const { puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([
        ...common,
        "--file",
        files.png,
        "--file",
        files.pdf,
        "--note-id",
        note1,
      ]);
      expect(run.exit, run.stderr.join("\n")).toEqual(Exit.void);
      expect(JSON.parse(run.stdout.join("\n"))).toMatchObject({
        noteId: note1,
        attachments: expectedAttachments,
        reply: null,
        stream: `Project/u-ana/${website}`,
      });
      expect(puts).toHaveLength(2);
      expect((yield* notes).notes).toMatchObject([
        { noteId: note1, body: "Shipped", attachments: expectedAttachments },
      ]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("refuses a file of the wrong type before any upload, as the server would", () => {
    const { presigned, puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([
        ...common,
        "--file",
        files.png,
        "--file",
        files.text,
        "--note-id",
        note1,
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
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("refuses a file that is too large before any upload, as the server would", () => {
    const { presigned, puts, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([...common, "--file", files.big, "--body", "Evidence"]);
      expect(run.exit._tag).toBe("Failure");
      expect(JSON.parse(run.stderr.join("\n"))).toEqual({
        _tag: "UploadTooLarge",
        attachmentId: expect.any(String),
        size: MaxUploadBytes + 1,
        maxSize: MaxUploadBytes,
      });
      expect(presigned).toEqual([]);
      expect(puts).toEqual([]);
      expect((yield* notes).notes).toHaveLength(1);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect("fails without the URL when storage refuses the upload, and writes nothing", () => {
    const { layer } = harness({ putStatus: 403 });
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([...common, "--file", files.png, "--note-id", note1]);
      expect(run.exit._tag).toBe("Failure");
      const shown = [...run.stdout, ...run.stderr, String(run.exit)].join("\n");
      expect(shown).toContain("status 403");
      expect(shown).not.toContain("memory://");
      expect((yield* notes).notes).toMatchObject([{ noteId: note1, attachments: [] }]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });

  it.effect.each([
    {
      name: "both --note-id and --body",
      extra: ["--note-id", note1, "--body", "Evidence"],
      message: "Pass either --note-id or --body, not both.",
    },
    {
      name: "neither --note-id nor --body",
      extra: [],
      message: "Pass --note-id to attach to an existing note, or --body to write a new one.",
    },
    {
      name: "--new-note-id without --body",
      extra: ["--note-id", note1, "--new-note-id", note2],
      message: "--new-note-id needs --body: it names the note --body creates.",
    },
  ])("refuses $name as a usage error", ({ extra, message }) => {
    const { presigned, layer } = harness();
    return Effect.gen(function* () {
      const files = yield* setUp;
      const run = yield* attach([...common, "--file", files.png, ...extra]);
      expect(run.exit._tag).toBe("Failure");
      expect(String(run.exit)).toContain(message);
      expect(presigned).toEqual([]);
    }).pipe(Effect.scoped, Effect.provide(layer));
  });
});
