import { describe, expect, it } from "@effect/vitest";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { AgentApi } from "../src/agent-api.api.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Noteit, NoteitHandlers } from "../src/noteit.model.ts";
import { noAttachmentFiles } from "../src/note/attachment-files.external.ts";
import { AttachmentId } from "../src/note/attachment.id.ts";
import { MaxUploadBytes } from "../src/note/upload-rules.ts";
import { memoryUploadStorageOf, UploadStorage } from "../src/note/upload-storage.ts";
import { UploadCheckLive } from "../src/upload-check.middleware.ts";
import { PeopleLookupLive } from "../src/people-lookup.middleware.ts";
import { RejectionRecorderLive } from "../src/rejection-recorder.ts";
import { HarnessSessionLookupLive } from "../src/harness-session.middleware.ts";
import { SourceLookupLive } from "../src/source-lookup.ts";
import { Session } from "../src/session.middleware.ts";
import {
  ana,
  anaInClaudeCode,
  brandSite,
  cites,
  evidence,
  homepage,
  hugeAttachment,
  missingAttachment,
  pageAttachment,
  quoteFile,
  relayedSource,
  relayedSourceKind,
  shot,
  website,
} from "./fixtures.ts";

const stored = new Map([
  [`pending/u-ana/${website}/${shot}`, { size: 1_000, contentType: "image/png" }],
  [
    `pending/u-ana/${website}/${hugeAttachment}`,
    { size: MaxUploadBytes + 1, contentType: "application/pdf" },
  ],
  [`pending/u-ana/${website}/${pageAttachment}`, { size: 10, contentType: "text/html" }],
  [`pending/u-ana/${website}/a-later`, { size: 10, contentType: "image/png" }],
]);
const Storage = Layer.succeed(UploadStorage, memoryUploadStorageOf(stored));

const World = Layer.mergeAll(
  Layer.succeed(Session, (effect) => Effect.provideService(effect, CurrentActor, anaInClaudeCode)),
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers).pipe(Layer.provide(Domain.InMemory))),
  Layer.provideMerge(Layer.mergeAll(Storage, noAttachmentFiles)),
);

const StuckStorage = Layer.succeed(UploadStorage, {
  ...memoryUploadStorageOf(
    new Map([
      [
        `pending/u-ana/${website}/${hugeAttachment}`,
        { size: MaxUploadBytes + 1, contentType: "application/pdf" },
      ],
    ]),
  ),
  discard: () => Effect.die("storage is down"),
});

const WorldWithStuckStorage = Layer.mergeAll(
  Layer.succeed(Session, (effect) => Effect.provideService(effect, CurrentActor, anaInClaudeCode)),
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers).pipe(Layer.provide(Domain.InMemory))),
  Layer.provideMerge(Layer.mergeAll(StuckStorage, noAttachmentFiles)),
);

const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };

describe("UploadCheck", () => {
  it.live("attaches an uploaded file as storage has it, and discards an upload it refuses", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource({
        spaceId: ana,
        sourceId: relayedSource,
        name: "A phone call",
        kind: relayedSourceKind,
      });
      yield* noteit.CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" });
      yield* noteit.CreateTask({ ...cites, ...onHomepage, title: "Homepage" });
      yield* noteit.AddNote({
        ...cites,
        ...onHomepage,
        noteId: evidence,
        body: "Evidence",
        attachments: [{ attachmentId: shot, fileName: "shot.png" }],
      });
      const { notes } = yield* noteit.TaskNotes({ taskId: homepage });
      expect(notes[0]?.attachments).toEqual([
        {
          attachmentId: shot,
          fileName: "shot.png",
          contentType: "image/png",
          size: 1_000,
          deleted: false,
        },
      ]);

      const attach = (attachmentId: AttachmentId) =>
        noteit
          .AttachFiles({
            ...cites,
            ...onHomepage,
            noteId: evidence,
            attachments: [{ attachmentId, fileName: "f" }],
          })
          .pipe(Effect.flip);
      expect(yield* attach(missingAttachment)).toMatchObject({
        _tag: "NoSuchUpload",
        attachmentId: missingAttachment,
      });
      expect(yield* attach(hugeAttachment)).toMatchObject({
        _tag: "UploadTooLarge",
        size: MaxUploadBytes + 1,
        maxSize: MaxUploadBytes,
      });
      expect(yield* attach(pageAttachment)).toMatchObject({
        _tag: "UnsupportedFileType",
        contentType: "text/html",
      });

      const log = yield* noteit.TaskActivityLog({ taskId: homepage });
      expect(log.entries.map((entry) => entry.outcome)).toMatchObject([
        { _tag: "Applied", event: { _tag: "TaskCreated" } },
        { _tag: "Applied", event: { _tag: "NoteAdded" } },
        { _tag: "Applied", event: { _tag: "FilesAttached" } },
        { _tag: "Rejected", command: "AttachFiles", rejection: { _tag: "NoSuchUpload" } },
        { _tag: "Rejected", command: "AttachFiles", rejection: { _tag: "UploadTooLarge" } },
        { _tag: "Rejected", command: "AttachFiles", rejection: { _tag: "UnsupportedFileType" } },
      ]);
      expect([...stored.keys()]).toEqual([
        `pending/u-ana/${website}/${shot}`,
        `pending/u-ana/${website}/a-later`,
      ]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("checks a reference's files against storage the same way, discarding a refused one", () =>
    Effect.gen(function* () {
      stored.set(`pending/u-ana/${website}/${hugeAttachment}`, {
        size: MaxUploadBytes + 1,
        contentType: "application/pdf",
      });
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource({
        spaceId: ana,
        sourceId: relayedSource,
        name: "A phone call",
        kind: relayedSourceKind,
      });
      yield* noteit.CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" });
      yield* noteit.CreateTask({ ...cites, ...onHomepage, title: "Homepage" });
      const refused = yield* noteit
        .AddReference({
          ...cites,
          ...onHomepage,
          referenceId: brandSite,
          title: "Brand guide",
          files: [{ attachmentId: hugeAttachment, fileName: "guide.pdf" }],
        })
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "UploadTooLarge", attachmentId: hugeAttachment });
      yield* noteit.AddReference({
        ...cites,
        ...onHomepage,
        referenceId: quoteFile,
        title: "Printer's quote",
        files: [{ attachmentId: shot, fileName: "quote.png" }],
      });
      const { references } = yield* noteit.TaskContext({ taskId: homepage });
      expect(references[0]?.files).toEqual([
        {
          attachmentId: shot,
          fileName: "quote.png",
          contentType: "image/png",
          size: 1_000,
          deleted: false,
        },
      ]);
      expect(stored.has(`pending/u-ana/${website}/${hugeAttachment}`)).toBe(false);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("still answers with the refusal when the upload can't be discarded", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource({
        spaceId: ana,
        sourceId: relayedSource,
        name: "A phone call",
        kind: relayedSourceKind,
      });
      yield* noteit.CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" });
      yield* noteit.CreateTask({ ...cites, ...onHomepage, title: "Homepage" });
      const refused = yield* noteit
        .AddNote({
          ...cites,
          ...onHomepage,
          noteId: evidence,
          body: "Evidence",
          attachments: [{ attachmentId: hugeAttachment, fileName: "huge.pdf" }],
        })
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "UploadTooLarge", attachmentId: hugeAttachment });
    }).pipe(Effect.scoped, Effect.provide(WorldWithStuckStorage)),
  );
});
