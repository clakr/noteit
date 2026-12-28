import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { AddNote, NoteAdded } from "../src/note/add-note.command.ts";
import { AttachFiles, FilesAttached } from "../src/note/attach-files.command.ts";
import { AttachmentAlreadyExists } from "../src/note/attachment-already-exists.rejection.ts";
import { AttachmentFiles } from "../src/note/attachment-files.external.ts";
import {
  AttachmentDeleted,
  DeleteAttachment,
  NoSuchAttachment,
} from "../src/note/delete-attachment.command.ts";
import { NoSuchNote } from "../src/note/no-such-note.rejection.ts";
import { NoSuchUpload } from "../src/note/no-such-upload.rejection.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { UnsupportedFileType } from "../src/note/unsupported-file-type.rejection.ts";
import { AllowedContentTypes, MaxUploadBytes } from "../src/note/upload-rules.ts";
import { UploadTooLarge } from "../src/note/upload-too-large.rejection.ts";
import { UploadUrl } from "../src/note/upload-url.query.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { UploadedFiles } from "../src/uploaded-files.context.ts";
import {
  afterAttachment,
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  beforeAttachment,
  ben,
  benInClaudeCode,
  cites,
  citing,
  evidence,
  homepage,
  indexed,
  missingNote,
  otherNote,
  shop,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const onEvidence = { ...onHomepage, noteId: evidence };
const actor = anaInClaudeCode;

const beforePng = { attachmentId: beforeAttachment, size: 120_000, contentType: "image/png" };
const afterPdf = { attachmentId: afterAttachment, size: 2_000_000, contentType: "application/pdf" };
const beforeFile = { attachmentId: beforeAttachment, fileName: "before.png" };
const afterFile = { attachmentId: afterAttachment, fileName: "after.pdf" };
const beforeAttached = { ...beforeFile, contentType: "image/png", size: 120_000 };
const afterAttached = { ...afterFile, contentType: "application/pdf", size: 2_000_000 };

const beforeKey = `u-ana/${website}/${beforeAttachment}`;
const afterKey = `u-ana/${website}/${afterAttachment}`;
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
          {
            projectId: website,
            attachmentId: beforeAttachment,
            contentType: "image/png",
            size: 120_000,
          },
          {
            attachmentId: beforeAttachment,
            url: `memory://pending/u-ana/${website}/${beforeAttachment}?type=image%2Fpng&size=120000&expires=900`,
            method: "PUT",
            headers: { "content-type": "image/png", "content-length": "120000" },
          },
        ),
        Story.query(
          UploadUrl,
          {
            ...at,
            attachmentId: afterAttachment,
            contentType: "application/pdf",
            size: MaxUploadBytes,
          },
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
        projectId: website,
        attachmentId: beforeAttachment,
        contentType: "image/png",
        size: MaxUploadBytes + 1,
      }),
      Story.rejected(
        new UploadTooLarge({
          attachmentId: beforeAttachment,
          size: MaxUploadBytes + 1,
          maxSize: MaxUploadBytes,
        }),
      ),
    ),
  );

  it.effect("rejects a file that isn't an image or a PDF", () =>
    story(
      ...evidenceNote,
      Story.query(UploadUrl, {
        projectId: website,
        attachmentId: beforeAttachment,
        contentType: "text/html",
        size: 10,
      }),
      Story.rejected(
        new UnsupportedFileType({
          attachmentId: beforeAttachment,
          contentType: "text/html",
          allowedTypes: AllowedContentTypes,
        }),
      ),
      Story.query(UploadUrl, {
        projectId: website,
        attachmentId: beforeAttachment,
        contentType: "image/svg+xml",
        size: 10,
      }),
      Story.rejected(
        new UnsupportedFileType({
          attachmentId: beforeAttachment,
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
      Story.query(UploadUrl, {
        projectId: website,
        attachmentId: beforeAttachment,
        contentType: "image/png",
        size: 10,
      }),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: beforeAttachment })),
      Story.query(UploadUrl, {
        projectId: shop,
        attachmentId: afterAttachment,
        contentType: "image/png",
        size: 10,
      }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(UploadUrl, {
        projectId: website,
        attachmentId: afterAttachment,
        contentType: "image/png",
        size: 10,
      }),
      Story.rejected(new NoSuchProject({ projectId: website })),
    ),
  );
});

describe("AttachFiles", () => {
  it.effect("attaches uploaded files to a note, as storage has them", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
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
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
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
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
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
      Story.rejected(new NoSuchUpload({ attachmentId: beforeAttachment })),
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
          attachmentId: beforeAttachment,
          size: MaxUploadBytes + 1,
          maxSize: MaxUploadBytes,
        }),
      ),
      Story.provide(UploadedFiles, [{ ...beforePng, contentType: "text/html" }]),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.rejected(
        new UnsupportedFileType({
          attachmentId: beforeAttachment,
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
        new NoteAdded({ ...cites, taskId: homepage, noteId: otherNote, body: "Other", actor }),
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: otherNote,
          attachments: [beforeAttached],
          actor,
        }),
      ),
      Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: beforeAttachment })),
      Story.when(
        new AttachFiles({
          ...cites,
          ...onHomepage,
          noteId: missingNote,
          attachments: [afterFile],
        }),
      ),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: missingNote })),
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
          noteId: otherNote,
          body: "Before and after",
          attachments: [beforeFile, afterFile],
        }),
      ),
      Story.then(
        anasWebsite,
        new NoteAdded({
          ...cites,
          taskId: homepage,
          noteId: otherNote,
          body: "Before and after",
          actor,
        }),
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: otherNote,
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
          noteId: otherNote,
          body: "Before",
          attachments: [beforeFile],
        }),
      ),
      Story.rejected(new NoSuchUpload({ attachmentId: beforeAttachment })),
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
      Story.given(anasTaskIndex, indexed(homepage)),
      ...evidenceNote,
      withBoth,
      Story.when(
        new DeleteAttachment({
          ...cites,
          ...onEvidence,
          attachmentId: beforeAttachment,
          reason: "Wrong shot",
        }),
      ),
      Story.then(
        anasWebsite,
        new AttachmentDeleted({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachmentId: beforeAttachment,
          actor,
          reason: "Wrong shot",
        }),
      ),
      Story.call(AttachmentFiles.remove, { keys: [beforeKey, pending(beforeKey)] }),
      Story.succeed(AttachmentFiles.remove, undefined),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes[0]?.attachments).toEqual([
          { ...beforeAttached, deleted: true },
          { ...afterAttached, deleted: false },
        ]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          reason: "Wrong shot",
          outcome: {
            _tag: "Applied",
            event: { _tag: "AttachmentDeleted", attachmentId: beforeAttachment },
          },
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
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: beforeAttachment })),
      Story.then(
        anasWebsite,
        new AttachmentDeleted({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachmentId: beforeAttachment,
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
            attachmentId: beforeAttachment,
            actor,
          }),
        ),
        Story.when(
          new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: beforeAttachment }),
        ),
        Story.then(anasWebsite),
        Story.when(new AttachFiles({ ...cites, ...onEvidence, attachments: [beforeFile] })),
        Story.rejected(new AttachmentAlreadyExists({ attachmentId: beforeAttachment })),
      ),
  );

  it.effect("flags a deletion on a completed task as a late note", () =>
    story(
      ...evidenceNote,
      withBoth,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: afterAttachment })),
      Story.then(
        anasWebsite,
        new AttachmentDeleted({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachmentId: afterAttachment,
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
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: beforeAttachment })),
      Story.rejected(
        new NoSuchAttachment({
          noteId: evidence,
          attachmentId: beforeAttachment,
          attachments: [afterAttachment],
        }),
      ),
      Story.when(
        new DeleteAttachment({
          ...cites,
          ...onHomepage,
          noteId: otherNote,
          attachmentId: afterAttachment,
        }),
      ),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: otherNote })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new DeleteAttachment({ ...cites, ...onEvidence, attachmentId: afterAttachment })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});
