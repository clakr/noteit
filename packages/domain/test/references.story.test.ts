import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { AddNote, NoteAdded } from "../src/note/add-note.command.ts";
import { AttachFiles, FilesAttached } from "../src/note/attach-files.command.ts";
import { AttachmentAlreadyExists } from "../src/note/attachment-already-exists.rejection.ts";
import { AttachmentFiles } from "../src/note/attachment-files.external.ts";
import { NoSuchUpload } from "../src/note/no-such-upload.rejection.ts";
import { UnsupportedFileType } from "../src/note/unsupported-file-type.rejection.ts";
import { AllowedContentTypes, MaxUploadBytes } from "../src/note/upload-rules.ts";
import { UploadTooLarge } from "../src/note/upload-too-large.rejection.ts";
import { UploadUrl } from "../src/note/upload-url.query.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import {
  NoSuchReference,
  ReferenceRemoved,
  RemoveReference,
} from "../src/reference/remove-reference.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import {
  AddReference,
  ReferenceAdded,
  ReferenceAlreadyExists,
  ReferenceHasNoContent,
} from "../src/reference/add-reference.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { UploadedFiles } from "../src/uploaded-files.context.ts";
import {
  afterAttachment,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  ana,
  beforeAttachment,
  ben,
  benInClaudeCode,
  brandSite,
  cites,
  citing,
  evidence,
  homepage,
  indexed,
  missingAttachment,
  missingReference,
  missingTask,
  otherNote,
  quoteFile,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };
const actor = anaInClaudeCode;

const homepageTask = [
  Story.given(anasTaskIndex, indexed(homepage)),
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
  ),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(UploadedFiles, [
    { attachmentId: beforeAttachment, size: 120_000, contentType: "image/png" },
    { attachmentId: afterAttachment, size: 2_000_000, contentType: "application/pdf" },
  ]),
] as const;

const quoteShot = { attachmentId: beforeAttachment, fileName: "quote.png" };
const quotePdf = { attachmentId: afterAttachment, fileName: "quote.pdf" };
const quoteShotStored = { ...quoteShot, contentType: "image/png", size: 120_000 };
const quotePdfStored = { ...quotePdf, contentType: "application/pdf", size: 2_000_000 };

const keyOf = (attachmentId: string) => `u-ana/${website}/${attachmentId}`;
const pending = (key: string) => `pending/${key}`;

const moved = (attachmentId: string) =>
  [
    Story.call(AttachmentFiles.move, {
      from: pending(keyOf(attachmentId)),
      to: keyOf(attachmentId),
    }),
    Story.succeed(AttachmentFiles.move, undefined),
  ] as const;

const brandCopy = "Fresh bread, baked every morning since 1987.";

const brandSiteAdded = new ReferenceAdded({
  ...cites,
  taskId: homepage,
  referenceId: brandSite,
  title: "Brand website",
  url: "https://brand.example",
  files: [],
  actor,
});

describe("AddReference", () => {
  it.effect("adds a reference with a link and a copy of the page's words, shown on the task", () =>
    story(
      ...homepageTask,
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: brandSite,
          title: "Brand website: about page",
          url: "https://brand.example/about",
          body: brandCopy,
        }),
      ),
      Story.then(
        anasWebsite,
        new ReferenceAdded({
          ...cites,
          taskId: homepage,
          referenceId: brandSite,
          title: "Brand website: about page",
          url: "https://brand.example/about",
          body: brandCopy,
          files: [],
          actor,
        }),
      ),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.references).toEqual([
          {
            referenceId: brandSite,
            title: "Brand website: about page",
            url: "https://brand.example/about",
            body: brandCopy,
            files: [],
            late: false,
            removed: false,
          },
        ]);
      }),
    ),
  );

  it.effect("rejects a reference with only a title", () =>
    story(
      ...homepageTask,
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: brandSite,
          title: "Brand website",
        }),
      ),
      Story.rejected(new ReferenceHasNoContent({ referenceId: brandSite })),
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: brandSite,
          title: "Brand website",
          files: [],
        }),
      ),
      Story.rejected(new ReferenceHasNoContent({ referenceId: brandSite })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a reference id the task already has", () =>
    story(
      ...homepageTask,
      Story.given(anasWebsite, brandSiteAdded),
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: brandSite,
          title: "Brand website, again",
          body: brandCopy,
        }),
      ),
      Story.rejected(new ReferenceAlreadyExists({ referenceId: brandSite })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("flags a reference added to a completed task as late", () =>
    story(
      ...homepageTask,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: brandSite,
          title: "Brand website",
          url: "https://brand.example",
        }),
      ),
      Story.then(anasWebsite, new ReferenceAdded({ ...brandSiteAdded, late: true })),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.references.map((reference) => reference.late)).toEqual([true]);
      }),
    ),
  );

  it.effect("adds a reference with uploaded files, as storage has them, and files them", () =>
    story(
      ...homepageTask,
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: quoteFile,
          title: "Printer's quote",
          files: [quoteShot, quotePdf, quotePdf],
        }),
      ),
      Story.then(
        anasWebsite,
        new ReferenceAdded({
          ...cites,
          taskId: homepage,
          referenceId: quoteFile,
          title: "Printer's quote",
          files: [quoteShotStored, quotePdfStored],
          actor,
        }),
      ),
      ...moved(beforeAttachment),
      ...moved(afterAttachment),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.references[0]?.files).toEqual([
          { ...quoteShotStored, deleted: false },
          { ...quotePdfStored, deleted: false },
        ]);
      }),
    ),
  );

  it.effect(
    "rejects a file that wasn't uploaded, is over 25 MB, or isn't an image or a PDF",
    () => {
      const addQuote = (file: typeof quoteShot) =>
        Story.when(
          new AddReference({
            ...cites,
            ...onHomepage,
            referenceId: quoteFile,
            title: "Printer's quote",
            files: [file],
          }),
        );
      return story(
        ...homepageTask,
        addQuote({ attachmentId: missingAttachment, fileName: "missing.png" }),
        Story.rejected(new NoSuchUpload({ attachmentId: missingAttachment })),
        Story.provide(UploadedFiles, [
          { attachmentId: beforeAttachment, size: MaxUploadBytes + 1, contentType: "image/png" },
        ]),
        addQuote(quoteShot),
        Story.rejected(
          new UploadTooLarge({
            attachmentId: beforeAttachment,
            size: MaxUploadBytes + 1,
            maxSize: MaxUploadBytes,
          }),
        ),
        Story.provide(UploadedFiles, [
          { attachmentId: beforeAttachment, size: 10, contentType: "text/html" },
        ]),
        addQuote(quoteShot),
        Story.rejected(
          new UnsupportedFileType({
            attachmentId: beforeAttachment,
            contentType: "text/html",
            allowedTypes: AllowedContentTypes,
          }),
        ),
        Story.then(anasWebsite),
      );
    },
  );

  it.effect("keeps attachment ids unique across notes and references, both ways", () =>
    story(
      ...homepageTask,
      Story.given(
        anasWebsite,
        new NoteAdded({ ...cites, taskId: homepage, noteId: evidence, body: "Evidence", actor }),
        new FilesAttached({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          attachments: [quoteShotStored],
          actor,
        }),
        new ReferenceAdded({
          ...cites,
          taskId: homepage,
          referenceId: brandSite,
          title: "Brand website",
          files: [quotePdfStored],
          actor,
        }),
      ),
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: quoteFile,
          title: "Printer's quote",
          files: [quoteShot],
        }),
      ),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: beforeAttachment })),
      Story.when(
        new AttachFiles({ ...cites, ...onHomepage, noteId: evidence, attachments: [quotePdf] }),
      ),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: afterAttachment })),
      Story.when(
        new AddNote({
          ...cites,
          ...onHomepage,
          noteId: otherNote,
          body: "The quote",
          attachments: [quotePdf],
        }),
      ),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: afterAttachment })),
      Story.then(anasWebsite),
    ),
  );
});

describe("UploadUrl", () => {
  it.effect("rejects an attachment id a reference's file already uses", () =>
    story(
      ...homepageTask,
      Story.given(
        anasWebsite,
        new ReferenceAdded({
          ...cites,
          taskId: homepage,
          referenceId: quoteFile,
          title: "Printer's quote",
          files: [quotePdfStored],
          actor,
        }),
      ),
      Story.query(UploadUrl, {
        projectId: website,
        attachmentId: afterAttachment,
        contentType: "application/pdf",
        size: 10,
      }),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: afterAttachment })),
    ),
  );
});

describe("RemoveReference", () => {
  const quoteAdded = new ReferenceAdded({
    ...cites,
    taskId: homepage,
    referenceId: quoteFile,
    title: "Printer's quote",
    body: "Total: 1,200",
    files: [quoteShotStored, quotePdfStored],
    actor,
  });
  const withBoth = Story.given(anasWebsite, brandSiteAdded, quoteAdded);

  it.effect("removes its files and keeps the record that it existed, marked removed", () =>
    story(
      ...homepageTask,
      withBoth,
      Story.when(
        new RemoveReference({
          ...cites,
          ...onHomepage,
          referenceId: quoteFile,
          reason: "Wrong quote",
        }),
      ),
      Story.then(
        anasWebsite,
        new ReferenceRemoved({
          ...cites,
          taskId: homepage,
          referenceId: quoteFile,
          attachmentIds: [beforeAttachment, afterAttachment],
          actor,
          reason: "Wrong quote",
        }),
      ),
      Story.call(AttachmentFiles.remove, {
        keys: [
          keyOf(beforeAttachment),
          pending(keyOf(beforeAttachment)),
          keyOf(afterAttachment),
          pending(keyOf(afterAttachment)),
        ],
      }),
      Story.succeed(AttachmentFiles.remove, undefined),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.references).toEqual([
          {
            referenceId: brandSite,
            title: "Brand website",
            url: "https://brand.example",
            body: null,
            files: [],
            late: false,
            removed: false,
          },
          {
            referenceId: quoteFile,
            title: "Printer's quote",
            url: null,
            body: "Total: 1,200",
            files: [
              { ...quoteShotStored, deleted: true },
              { ...quotePdfStored, deleted: true },
            ],
            late: false,
            removed: true,
          },
        ]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          reason: "Wrong quote",
          outcome: {
            _tag: "Applied",
            event: { _tag: "ReferenceRemoved", referenceId: quoteFile },
          },
        });
      }),
    ),
  );

  it.effect("records nothing for a reference already removed, and won't take its ids again", () =>
    story(
      ...homepageTask,
      withBoth,
      Story.given(
        anasWebsite,
        new ReferenceRemoved({
          ...cites,
          taskId: homepage,
          referenceId: quoteFile,
          attachmentIds: [beforeAttachment, afterAttachment],
          actor,
        }),
      ),
      Story.when(new RemoveReference({ ...cites, ...onHomepage, referenceId: quoteFile })),
      Story.then(anasWebsite),
      Story.when(
        new AddReference({
          ...cites,
          ...onHomepage,
          referenceId: quoteFile,
          title: "Printer's quote",
          body: "Total: 1,100",
        }),
      ),
      Story.rejected(new ReferenceAlreadyExists({ referenceId: quoteFile })),
      Story.query(UploadUrl, {
        projectId: website,
        attachmentId: beforeAttachment,
        contentType: "image/png",
        size: 10,
      }),
      Story.rejected(new AttachmentAlreadyExists({ attachmentId: beforeAttachment })),
    ),
  );

  it.effect("flags a removal on a completed task as late", () =>
    story(
      ...homepageTask,
      withBoth,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new RemoveReference({ ...cites, ...onHomepage, referenceId: brandSite })),
      Story.then(
        anasWebsite,
        new ReferenceRemoved({
          ...cites,
          taskId: homepage,
          referenceId: brandSite,
          attachmentIds: [],
          late: true,
          actor,
        }),
      ),
    ),
  );

  it.effect(
    "rejects a reference the task doesn't have, listing its references, a missing task and another user",
    () =>
      story(
        ...homepageTask,
        withBoth,
        Story.when(new RemoveReference({ ...cites, ...onHomepage, referenceId: missingReference })),
        Story.rejected(
          new NoSuchReference({
            taskId: homepage,
            referenceId: missingReference,
            references: [brandSite, quoteFile],
          }),
        ),
        Story.when(
          new RemoveReference({
            ...cites,
            ...onHomepage,
            taskId: missingTask,
            referenceId: brandSite,
          }),
        ),
        Story.rejected(new NoSuchTask({ taskId: missingTask })),
        Story.provide(CurrentActor, benInClaudeCode),
        citing,
        Story.when(new RemoveReference({ ...cites, ...onHomepage, referenceId: brandSite })),
        Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
        Story.then(anasWebsite),
      ),
  );
});
