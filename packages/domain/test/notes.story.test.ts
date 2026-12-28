import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { AddNote, NoteAdded } from "../src/note/add-note.command.ts";
import { EditNote, NoteEdited } from "../src/note/edit-note.command.ts";
import { NoSuchNote } from "../src/note/no-such-note.rejection.ts";
import { NoteAlreadyExists } from "../src/note/note-already-exists.rejection.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { ReplaceInNote } from "../src/note/replace-in-note.command.ts";
import { type ShownNote, showNotes } from "../src/note/shown-note.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UploadedFiles } from "../src/uploaded-files.context.ts";
import {
  ana,
  anaInClaudeCode,
  anaInOpenCode,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  cites,
  citing,
  evidence,
  footer,
  homepage,
  indexed,
  note2,
  shop,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const actor = anaInClaudeCode;

const created = (taskId: TaskId) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: "",
    sectionId: null,
    parentId: null,
    actor,
  });

const homepageTask = [
  Story.given(anasWebsite, websiteCreated, created(homepage)),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(UploadedFiles, []),
] as const;

const evidenceAdded = new NoteAdded({
  ...cites,
  taskId: homepage,
  noteId: evidence,
  body: "Hero copy **updated**",
  actor,
});

describe("AddNote", () => {
  it.effect("writes a plain Markdown note on a task", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.when(
        new AddNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy **updated**" }),
      ),
      Story.then(anasWebsite, evidenceAdded),
      Story.query(
        TaskNotes,
        { taskId: homepage },
        {
          notes: [
            {
              noteId: evidence,
              body: "Hero copy **updated**",
              late: false,
              attachments: [],
              fyi: null,
              replacedBy: null,
              addedAt: storyStart,
              editedAt: null,
            },
          ],
        },
      ),
    ),
  );

  it.effect("flags a note on a completed task as a late note", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(
        new AddNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy **updated**" }),
      ),
      Story.then(
        anasWebsite,
        new NoteAdded({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Hero copy **updated**",
          late: true,
          actor,
        }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes[0]?.late).toBe(true);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toMatchObject({
          _tag: "Applied",
          event: { _tag: "NoteAdded", late: true },
          late: true,
        });
      }),
    ),
  );

  it.effect("rejects a note id the task already has", () =>
    story(
      ...homepageTask,
      Story.given(anasWebsite, evidenceAdded),
      Story.when(new AddNote({ ...cites, ...onHomepage, noteId: evidence, body: "Again" })),
      Story.rejected(new NoteAlreadyExists({ noteId: evidence })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a missing task or project, and another user's space", () =>
    story(
      ...homepageTask,
      Story.when(new AddNote({ ...cites, ...at, taskId: footer, noteId: evidence, body: "x" })),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.when(
        new AddNote({
          ...cites,
          spaceId: ana,
          projectId: shop,
          taskId: homepage,
          noteId: evidence,
          body: "x",
        }),
      ),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new AddNote({ ...cites, ...onHomepage, noteId: evidence, body: "Planted" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("EditNote", () => {
  it.effect("replaces a note's body, keeping the previous one in the activity log", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.given(anasWebsite, evidenceAdded),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(
        new EditNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy *final*" }),
      ),
      Story.then(
        anasWebsite,
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Hero copy *final*",
          previousBody: "Hero copy **updated**",
          actor: anaInOpenCode,
        }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes.map((n) => n.body)).toEqual(["Hero copy *final*"]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          actor: anaInOpenCode,
          outcome: {
            _tag: "Applied",
            event: {
              _tag: "NoteEdited",
              body: "Hero copy *final*",
              previousBody: "Hero copy **updated**",
            },
          },
        });
      }),
    ),
  );

  it.effect("records nothing when the body is the same", () =>
    story(
      ...homepageTask,
      Story.given(anasWebsite, evidenceAdded),
      Story.when(
        new EditNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy **updated**" }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("flags an edit on a completed task as a late note", () =>
    story(
      ...homepageTask,
      Story.given(
        anasWebsite,
        evidenceAdded,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new EditNote({ ...cites, ...onHomepage, noteId: evidence, body: "Typo fixed" })),
      Story.then(
        anasWebsite,
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Typo fixed",
          previousBody: "Hero copy **updated**",
          late: true,
          actor,
        }),
      ),
    ),
  );

  it.effect("rejects a note the task doesn't have, and another user's space", () =>
    story(
      ...homepageTask,
      Story.when(new EditNote({ ...cites, ...onHomepage, noteId: evidence, body: "x" })),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: evidence })),
      Story.given(anasWebsite, evidenceAdded),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new EditNote({ ...cites, ...onHomepage, noteId: evidence, body: "Planted" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("TaskNotes", () => {
  it.effect("lists a task's notes oldest first, and refuses a missing task or another user", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage), indexed(footer)),
      ...homepageTask,
      Story.given(
        anasWebsite,
        evidenceAdded,
        new NoteAdded({
          ...cites,
          taskId: homepage,
          noteId: note2,
          body: "Second",
          actor,
        }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes.map((n) => n.noteId)).toEqual([evidence, note2]);
      }),
      Story.query(TaskNotes, { taskId: footer }),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(TaskNotes, { taskId: homepage }),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
    ),
  );
});

describe("note times", () => {
  const added = "2026-03-02T09:00:00.000Z";
  const edited = "2026-03-04T15:30:00.000Z";
  const editedAgain = "2026-03-05T08:00:00.000Z";

  const timesOf = (notes: ReadonlyArray<ShownNote>) =>
    notes.map(({ noteId, addedAt, editedAt }) => ({
      noteId,
      addedAt: addedAt === null ? null : DateTime.formatIso(addedAt),
      editedAt: editedAt === null ? null : DateTime.formatIso(editedAt),
    }));

  it.effect("gives a new note the time it was added, and no edit time", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.clock(added),
      Story.when(new AddNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy" })),
      Story.then(
        anasWebsite,
        new NoteAdded({ ...cites, taskId: homepage, noteId: evidence, body: "Hero copy", actor }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(timesOf(result.notes)).toEqual([
          { noteId: evidence, addedAt: added, editedAt: null },
        ]);
      }),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(timesOf(context.notes)).toEqual([
          { noteId: evidence, addedAt: added, editedAt: null },
        ]);
      }),
    ),
  );

  it.effect("keeps when a note was added and gives the time of its latest edit", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.clock(added),
      Story.when(new AddNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy" })),
      Story.clock(edited),
      Story.when(new EditNote({ ...cites, ...onHomepage, noteId: evidence, body: "Hero copy v2" })),
      Story.clock(editedAgain),
      Story.when(
        new ReplaceInNote({ ...cites, ...onHomepage, noteId: evidence, find: "v2", replace: "v3" }),
      ),
      Story.then(
        anasWebsite,
        new NoteAdded({ ...cites, taskId: homepage, noteId: evidence, body: "Hero copy", actor }),
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Hero copy v2",
          previousBody: "Hero copy",
          actor,
        }),
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Hero copy v3",
          previousBody: "Hero copy v2",
          actor,
        }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(timesOf(result.notes)).toEqual([
          { noteId: evidence, addedAt: added, editedAt: editedAgain },
        ]);
      }),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(timesOf(context.notes)).toEqual([
          { noteId: evidence, addedAt: added, editedAt: editedAgain },
        ]);
      }),
    ),
  );

  it.effect("reads the times of notes rebuilt from stored events", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.clock(added),
      Story.given(anasWebsite, evidenceAdded),
      Story.clock(edited),
      Story.given(
        anasWebsite,
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Hero copy *final*",
          previousBody: "Hero copy **updated**",
          actor,
        }),
        new NoteAdded({ ...cites, taskId: homepage, noteId: note2, body: "Second", actor }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(timesOf(result.notes)).toEqual([
          { noteId: evidence, addedAt: added, editedAt: edited },
          { noteId: note2, addedAt: edited, editedAt: null },
        ]);
      }),
    ),
  );

  it("leaves the times null for a note with no stored event", () => {
    const note = {
      noteId: evidence,
      body: "Hero copy",
      late: false,
      attachments: [],
      fyi: null,
      replacedBy: null,
    };
    expect(showNotes([note], Option.none())).toEqual([{ ...note, addedAt: null, editedAt: null }]);
  });
});
