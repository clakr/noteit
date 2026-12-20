import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { AddNote, NoteAdded } from "../src/note/add-note.command.ts";
import { AttachFiles, FilesAttached } from "../src/note/attach-files.command.ts";
import { AttachmentAlreadyExists } from "../src/note/attachment-already-exists.rejection.ts";
import { AttachmentFiles } from "../src/note/attachment-files.external.ts";
import { AttachmentId } from "../src/note/attachment.id.ts";
import {
  AttachmentDeleted,
  DeleteAttachment,
  NoSuchAttachment,
} from "../src/note/delete-attachment.command.ts";
import { NoSuchNote } from "../src/note/no-such-note.rejection.ts";
import { NoSuchUpload } from "../src/note/no-such-upload.rejection.ts";
import { NoteId } from "../src/note/note.id.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { UnsupportedFileType } from "../src/note/unsupported-file-type.rejection.ts";
import { AllowedContentTypes, MaxUploadBytes } from "../src/note/upload-rules.ts";
import { UploadTooLarge } from "../src/note/upload-too-large.rejection.ts";
import { UploadUrl } from "../src/note/upload-url.query.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UploadedFiles } from "../src/uploaded-files.context.ts";
import {
  ana,
  anaInClaudeCode,
  anasWebsite,
  ben,
  benInClaudeCode,
  shop,
  storyOptions,
  website,
  websiteCreated,
  cites,
  citing,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const homepage = TaskId.make("t-homepage");
const evidence = NoteId.make("n-evidence");
const other = NoteId.make("n-other");
const before = AttachmentId.make("a-before");
const after = AttachmentId.make("a-after");
const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const onEvidence = { ...onHomepage, noteId: evidence };
const actor = anaInClaudeCode;

const beforePng = { attachmentId: before, size: 120_000, contentType: "image/png" };
const afterPdf = { attachmentId: after, size: 2_000_000, contentType: "application/pdf" };
const beforeFile = { attachmentId: before, fileName: "before.png" };
const afterFile = { attachmentId: after, fileName: "after.pdf" };
const beforeAttached = { ...beforeFile, contentType: "image/png", size: 120_000 };
const afterAttached = { ...afterFile, contentType: "application/pdf", size: 2_000_000 };

const beforeKey = "u-ana/p-website/a-before";
const afterKey = "u-ana/p-website/a-after";
const pending = (key: string) => `pending/${key}`;

const moved = (key: string) =>
  [
    Story.call(AttachmentFiles.move, { from: pending(key), to: key }),
    Story.succeed(AttachmentFiles.move, undefined),
  ] as const;

const evidenceAdded = new NoteAdded({
  ...cites,
  taskId: homepage,
  noteId: evidence,
  body: "Evidence",
  actor,
});

const evidenceNote = [
  Story.given(
    anasWebsite,
    websiteCreated,
    new TaskCreated({
      ...cites,
      taskId: homepage,
      title: "Homepage",
      description: "",
      sectionId: null,
      parentId: null,
      actor,
    }),
    evidenceAdded,
  ),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(UploadedFiles, [beforePng, afterPdf]),
] as const;

describe("UploadUrl", () => {
  it.effect(
    "hands out a URL to PUT one image or PDF, signed for its type and size, for 15 minutes from now (the test clock starts at the epoch)",
    () =>
      story(
        ...evidenceNote,
        Story.query(
          UploadUrl,
          { ...at, attachmentId: before, contentType: "image/png", size: 120_000 },
          {
            attachmentId: before,
            url: "memory://pending/u-ana/p-website/a-before?type=image%2Fpng&size=120000&expires=900",
            method: "PUT",
            headers: { "content-type": "image/png", "content-length": "120000" },
          },
        ),
        Story.query(
          UploadUrl,
          { ...at, attachmentId: after, contentType: "application/pdf", size: MaxUploadBytes },
          (grant) => {
            expect(grant.expiresAt.toJSON()).toBe("1970-01-01T00:15:00.000Z");
          },
        ),
      ),
  );

  it.effect("rejects a file over 25 MB", () =>
    story(
      ...evidenceNote,
      Story.query(UploadUrl, {
        ...at,
        attachmentId: before,
        contentType: "image/png",
        size: MaxUploadBytes + 1,
      }),
      Story.rejected(
        new UploadTooLarge({
          attachmentId: before,
          size: MaxUploadBytes + 1,
          maxSize: MaxUploadBytes,
        }),
      ),
    ),
  );

  it.effect("rejects a file that isn't an image or a PDF", () =>
    story(
      ...evidenceNote,
      Story.query(UploadUrl, { ...at, attachmentId: before, contentType: "text/html", size: 10 }),
      Story.rejected(
        new UnsupportedFileType({
          attachmentId: before,
          contentType: "text/html",
          allowedTypes: AllowedContentTypes,
        }),
      ),
      Story.query(UploadUrl, {
        ...at,
        attachmentId: before,
        contentType: "image/svg+xml",
        size: 10,
      }),
      Story.rejected(
        new UnsupportedFileType({
          attachmentId: before,
          contentType: "image/svg+xml",
          allowedTypes: AllowedContentTypes,
        }),
      ),
    ),
  );

  it.effect("rejects an attachment id already used, a missing project and another user", () =>
    story(
      ...evidenceNote,
      Story.given(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [beforeAttached],
          actor,
        }),
      ),
      Story.query(UploadUrl, { ...at, attachmentId: before, contentType: "image/png", size: 10 }),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: before })),
      Story.query(UploadUrl, {
        spaceId: ana,
        projectId: shop,
        attachmentId: after,
        contentType: "image/png",
        size: 10,
      }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(UploadUrl, { ...at, attachmentId: after, contentType: "image/png", size: 10 }),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("AttachFiles", () => {
  it.effect("attaches uploaded files to a note, as storage has them", () =>
    story(
      ...evidenceNote,
      Story.when(
        new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile, afterFile] }),
      ),
      Story.then(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [beforeAttached, afterAttached],
          actor,
        }),
      ),
      ...moved(beforeKey),
      ...moved(afterKey),
      Story.query(TaskNotes, onHomepage, (result) => {
        expect(result.notes[0]?.attachments).toEqual([
          { ...beforeAttached, deleted: false },
          { ...afterAttached, deleted: false },
        ]);
      }),
    ),
  );

  it.effect("leaves files already on the note as they are", () =>
    story(
      ...evidenceNote,
      Story.given(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [beforeAttached],
          actor,
        }),
      ),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.then(anasWebsite),
      Story.when(
        new AttachFiles({
          ...cites,
          ...onEvidence,
          attachments: [beforeFile, afterFile, afterFile],
        }),
      ),
      Story.then(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [afterAttached],
          actor,
        }),
      ),
      ...moved(afterKey),
    ),
  );

  it.effect("flags files attached on a completed task as a late note", () =>
    story(
      ...evidenceNote,
      Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: homepage, actor })),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.then(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [beforeAttached],
          late: true,
          actor,
        }),
      ),
      ...moved(beforeKey),
    ),
  );

  it.effect("rejects a file that wasn't uploaded", () =>
    story(
      ...evidenceNote,
      Story.provide(UploadedFiles, [afterPdf]),
      Story.when(
        new AttachFiles({ ...cites, ...onEvidence, attachments: [afterFile, beforeFile] }),
      ),
      Story.rejected(new NoSuchUpload({ attachmentId: before })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects an uploaded file over 25 MB, or not an image or PDF", () =>
    story(
      ...evidenceNote,
      Story.provide(UploadedFiles, [{ ...beforePng, size: MaxUploadBytes + 1 }]),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.rejected(
        new UploadTooLarge({
          attachmentId: before,
          size: MaxUploadBytes + 1,
          maxSize: MaxUploadBytes,
        }),
      ),
      Story.provide(UploadedFiles, [{ ...beforePng, contentType: "text/html" }]),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.rejected(
        new UnsupportedFileType({
          attachmentId: before,
          contentType: "text/html",
          allowedTypes: AllowedContentTypes,
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a file another note uses, a missing note and another user", () =>
    story(
      ...evidenceNote,
      Story.given(
        anasWebsite,
        new NoteAdded({ ...cites, taskId: homepage, noteId: other, body: "Other", actor }),
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: other,
          attachments: [beforeAttached],
          actor,
        }),
      ),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: before })),
      Story.when(
        new AttachFiles({
          ...cites,
          ...onHomepage,
          noteId: NoteId.make("n-gone"),
          attachments: [afterFile],
        }),
      ),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: NoteId.make("n-gone") })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [afterFile] })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("AddNote with attachments", () => {
  it.effect("writes the note and attaches its files in one write", () =>
    story(
      ...evidenceNote,
      Story.when(
        new AddNote({
          ...cites,
          ...onHomepage,
          noteId: other,
          body: "Before and after",
          attachments: [beforeFile, afterFile],
        }),
      ),
      Story.then(
        anasWebsite,
        new NoteAdded({
          ...cites,
          taskId: homepage,
          noteId: other,
          body: "Before and after",
          actor,
        }),
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: other,
          attachments: [beforeAttached, afterAttached],
          actor,
        }),
      ),
      ...moved(beforeKey),
      ...moved(afterKey),
    ),
  );

  it.effect("writes nothing when a file is rejected", () =>
    story(
      ...evidenceNote,
      Story.provide(UploadedFiles, []),
      Story.when(
        new AddNote({
          ...cites,
          ...onHomepage,
          noteId: other,
          body: "Before",
          attachments: [beforeFile],
        }),
      ),
      Story.rejected(new NoSuchUpload({ attachmentId: before })),
      Story.then(anasWebsite),
    ),
  );
});

describe("DeleteAttachment", () => {
  const withBoth = Story.given(
    anasWebsite,
    new FilesAttached({
      ...cites,
      taskId: homepage,
      noteId: evidence,
      attachments: [beforeAttached, afterAttached],
      actor,
    }),
  );

  it.effect("removes the file and keeps the record that it existed", () =>
    story(
      ...evidenceNote,
      withBoth,
      Story.when(
        new DeleteAttachment({
          ...cites,
          ...onEvidence,
          attachmentId: before,
          reason: "Wrong shot",
        }),
      ),
      Story.then(
        anasWebsite,
        new AttachmentDeleted({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachmentId: before,
          actor,
          reason: "Wrong shot",
        }),
      ),
      Story.call(AttachmentFiles.remove, { keys: [beforeKey, pending(beforeKey)] }),
      Story.succeed(AttachmentFiles.remove, undefined),
      Story.query(TaskNotes, onHomepage, (result) => {
        expect(result.notes[0]?.attachments).toEqual([
          { ...beforeAttached, deleted: true },
          { ...afterAttached, deleted: false },
        ]);
      }),
      Story.query(TaskActivityLog, onHomepage, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          reason: "Wrong shot",
          outcome: { _tag: "Applied", event: { _tag: "AttachmentDeleted", attachmentId: before } },
        });
      }),
    ),
  );

  it.effect("removes a file attached and deleted at once, after moving it, from both keys", () =>
    story(
      ...evidenceNote,
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.then(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [beforeAttached],
          actor,
        }),
      ),
      Story.call(AttachmentFiles.move, { from: pending(beforeKey), to: beforeKey }),
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: before })),
      Story.then(
        anasWebsite,
        new AttachmentDeleted({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachmentId: before,
          actor,
        }),
      ),
      Story.succeed(AttachmentFiles.move, undefined),
      Story.call(AttachmentFiles.remove, { keys: [beforeKey, pending(beforeKey)] }),
      Story.succeed(AttachmentFiles.remove, undefined),
    ),
  );

  it.effect(
    "records nothing for an attachment already deleted, and won't attach its id again",
    () =>
      story(
        ...evidenceNote,
        withBoth,
        Story.given(
          anasWebsite,
          new AttachmentDeleted({
            ...cites,
            taskId: homepage,
            noteId: evidence,
            attachmentId: before,
            actor,
          }),
        ),
        Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: before })),
        Story.then(anasWebsite),
        Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
        Story.rejected(new AttachmentAlreadyExists({ attachmentId: before })),
      ),
  );

  it.effect("flags a deletion on a completed task as a late note", () =>
    story(
      ...evidenceNote,
      withBoth,
      Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: homepage, actor })),
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: after })),
      Story.then(
        anasWebsite,
        new AttachmentDeleted({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachmentId: after,
          late: true,
          actor,
        }),
      ),
      Story.call(AttachmentFiles.remove, { keys: [afterKey, pending(afterKey)] }),
      Story.succeed(AttachmentFiles.remove, undefined),
    ),
  );

  it.effect("rejects an attachment the note doesn't have, a missing note and another user", () =>
    story(
      ...evidenceNote,
      Story.given(
        anasWebsite,
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [afterAttached],
          actor,
        }),
      ),
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: before })),
      Story.rejected(
        new NoSuchAttachment({ noteId: evidence, attachmentId: before, attachments: [after] }),
      ),
      Story.when(
        new DeleteAttachment({ ...cites, ...onHomepage, noteId: other, attachmentId: after }),
      ),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: other })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: after })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});
