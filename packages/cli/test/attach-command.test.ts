import * as Domain from "@alchemy.run/domain";
import { kebab } from "@alchemy.run/domain/Cli";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { AgentApi } from "@noteit/domain/agent-api.api";
import { AllowedContentTypes, MaxUploadBytes } from "@noteit/domain/note/upload-rules";
import {
  memoryUploadStorageOf,
  type StoredFile,
  UploadStorage,
} from "@noteit/domain/note/upload-storage";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Layer from "effect/Layer";
import { apiCommand } from "../src/api-command.ts";
import { attachCommand } from "../src/attach-command.ts";
import { actor, world } from "./world.ts";
import { note1, note2, sessionSource, task1, website } from "./fixtures.ts";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6]);
const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF\n");
const text = new TextEncoder().encode("not an image\n");

const at = { spaceId: actor.userId, projectId: website };
const source = { sourceId: sessionSource };

const firstUuid = "01010101-0101-4101-8101-010101010101";
const secondUuid = "02020202-0202-4202-8202-020202020202";

const countingRandom = () => {
  let draws = 0;
  return Layer.succeed(
    SecureRandom.SecureRandom,
    SecureRandom.make((size) => new Uint8Array(size).fill(++draws)),
  );
};

interface Put {
  readonly key: string;
  readonly headers: Readonly<Record<string, string>>;
}

const harness = (options: { readonly putStatus?: number } = {}) => {
  const stored = new Map<string, StoredFile>();
  const presigned: Array<string> = [];
  const puts: Array<Put> = [];
  const memory = memoryUploadStorageOf(stored);
  const storage = Layer.succeed(
    UploadStorage,
    UploadStorage.of({
      ...memory,
      presignUpload: (grant) =>
        Effect.sync(() => presigned.push(grant.key)).pipe(
          Effect.andThen(memory.presignUpload(grant)),
        ),
    }),
  );
  const fakeR2 = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, url) =>
      Effect.sync(() => {
        const key = url.host + url.pathname;
        puts.push({ key, headers: request.headers });
        const status = options.putStatus ?? 200;
        if (status === 200 && request.body._tag === "Uint8Array")
          stored.set(key, {
            size: request.body.body.length,
            contentType: request.headers["content-type"] ?? null,
          });
        return HttpClientResponse.fromWeb(request, new Response(null, { status }));
      }),
    ),
  );
  const layer = Layer.mergeAll(Domain.protocolInProcess(AgentApi), fakeR2, countingRandom()).pipe(
    Layer.provideMerge(world(storage)),
    Layer.provideMerge(NodeServices.layer),
  );
  return { presigned, puts, layer };
};

const captured = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const stdout: Array<string> = [];
    const stderr: Array<string> = [];
    const exit = yield* effect.pipe(
      Effect.provideService(Console.Console, {
        ...console,
        log: (text: string) => void stdout.push(text),
        error: (text: string) => void stderr.push(text),
      }),
      Effect.exit,
    );
    return { exit, stdout, stderr };
  });

const api = (call: string, input: object) =>
  captured(
    Command.runWith(apiCommand, { version: "0.0.0" })([
      kebab(call),
      "--json",
      JSON.stringify({ input, consistency: "strong" }),
    ]),
  ).pipe(
    Effect.map(({ exit, stdout, stderr }) => {
      expect(exit, stderr.join("\n")).toEqual(Exit.void);
      return JSON.parse(stdout.join("\n"));
    }),
  );

const attach = (args: ReadonlyArray<string>) =>
  captured(Command.runWith(attachCommand, { version: "0.0.0" })(args));

const setUp = Effect.gen(function* () {
  yield* api("CreateSource", {
    spaceId: actor.userId,
    sourceId: source.sourceId,
    name: "This session",
    kind: { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
  });
  yield* api("CreateProject", { ...at, name: "Website", source });
  yield* api("CreateTask", { ...at, taskId: task1, title: "Homepage", source });
  yield* api("AddNote", { ...at, taskId: task1, noteId: note1, body: "Shipped", source });
  const fs = yield* FileSystem.FileSystem;
  const dir = yield* fs.makeTempDirectoryScoped();
  const file = (name: string, content: Uint8Array, size?: number) =>
    Effect.gen(function* () {
      const path = `${dir}/${name}`;
      yield* fs.writeFile(path, content);
      if (size !== undefined) yield* fs.truncate(path, size);
      return path;
    });
  return {
    png: yield* file("shot.png", png),
    pdf: yield* file("quote.pdf", pdf),
    text: yield* file("notes.png", text),
    big: yield* file("huge.png", png, MaxUploadBytes + 1),
  };
});

const common = [
  "--space-id",
  actor.userId,
  "--project-id",
  at.projectId,
  "--task-id",
  task1,
  "--source-id",
  source.sourceId,
];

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
