import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Schema from "effect/Schema";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { FyiAdded } from "../src/note/add-fyi.command.ts";
import { NoteAdded } from "../src/note/add-note.command.ts";
import { NoSuchNote } from "../src/note/no-such-note.rejection.ts";
import { Note } from "../src/note/note.ts";
import { NoteId } from "../src/note/note.id.ts";
import { OpenFyis } from "../src/note/open-fyis.query.ts";
import {
  NoteAlreadyReplaced,
  NoteReplaced,
  NoteReplacesItself,
  ReplaceNote,
  ReplacementIsReplaced,
} from "../src/note/replace-note.command.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { Noteit } from "../src/noteit.model.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectState } from "../src/project/project.aggregate.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  carla,
  cites,
  citing,
  draftNote,
  finalNote,
  footer,
  fyiNote,
  homepage,
  indexed,
  latestNote,
  missingNote,
  missingSource,
  missingTask,
  oldNote,
  oldTask,
  onFooter,
  shop,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInClaudeCode;
const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };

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

const noteAdded = (noteId: NoteId, body: string, taskId: TaskId = homepage) =>
  new NoteAdded({ ...cites, taskId, noteId, body, actor });

const replaced = (noteId: NoteId, replacedBy: NoteId) =>
  new NoteReplaced({ ...cites, taskId: homepage, noteId, replacedBy, actor });

const replace = (noteId: NoteId, replacedBy: NoteId) =>
  new ReplaceNote({ ...cites, ...onHomepage, noteId, replacedBy });

const homepageNotes = [
  Story.given(
    anasWebsite,
    websiteCreated,
    created(homepage),
    created(footer),
    noteAdded(draftNote, "Hero copy draft"),
    noteAdded(finalNote, "Hero copy final"),
    noteAdded(latestNote, "Hero copy after the client call"),
    noteAdded(onFooter, "Footer links", footer),
  ),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

describe("ReplaceNote", () => {
  it.effect("marks a note as replaced by another, keeping its body", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageNotes,
      Story.when(replace(draftNote, finalNote)),
      Story.then(anasWebsite, replaced(draftNote, finalNote)),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes.slice(0, 2)).toEqual([
          {
            noteId: draftNote,
            body: "Hero copy draft",
            late: false,
            attachments: [],
            fyi: null,
            replacedBy: finalNote,
            addedAt: storyStart,
            editedAt: null,
          },
          {
            noteId: finalNote,
            body: "Hero copy final",
            late: false,
            attachments: [],
            fyi: null,
            replacedBy: null,
            addedAt: storyStart,
            editedAt: null,
          },
        ]);
      }),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.notes[0]?.replacedBy).toBe(finalNote);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          actor,
          outcome: {
            _tag: "Applied",
            event: {
              _tag: "NoteReplaced",
              taskId: homepage,
              noteId: draftNote,
              replacedBy: finalNote,
            },
          },
        });
      }),
    ),
  );

  it.effect("records nothing when the note is already replaced by the same note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draftNote, finalNote)),
      Story.when(replace(draftNote, finalNote)),
      Story.then(anasWebsite),
    ),
  );

  it.effect("checks the citation even when the note is already replaced by the same note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draftNote, finalNote)),
      Story.provide(CitedSource, null),
      Story.when(
        new ReplaceNote({
          ...onHomepage,
          noteId: draftNote,
          replacedBy: finalNote,
          source: { sourceId: missingSource },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: missingSource })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("flags a replacement on a completed task as a late note", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageNotes,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(replace(draftNote, finalNote)),
      Story.then(
        anasWebsite,
        new NoteReplaced({
          ...cites,
          taskId: homepage,
          noteId: draftNote,
          replacedBy: finalNote,
          late: true,
          actor,
        }),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toMatchObject({
          _tag: "Applied",
          event: { _tag: "NoteReplaced", late: true },
          late: true,
        });
      }),
    ),
  );

  it.effect("rejects a note the task doesn't have", () =>
    story(
      ...homepageNotes,
      Story.when(replace(missingNote, finalNote)),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: missingNote })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a replacement that is missing or on another task", () =>
    story(
      ...homepageNotes,
      Story.when(replace(draftNote, missingNote)),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: missingNote })),
      Story.when(replace(draftNote, onFooter)),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: onFooter })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a note replacing itself", () =>
    story(
      ...homepageNotes,
      Story.when(replace(draftNote, draftNote)),
      Story.rejected(new NoteReplacesItself({ taskId: homepage, noteId: draftNote })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a note already replaced by a different note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draftNote, finalNote)),
      Story.when(replace(draftNote, latestNote)),
      Story.rejected(
        new NoteAlreadyReplaced({ taskId: homepage, noteId: draftNote, replacedBy: finalNote }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a replacement that is itself replaced, which also prevents cycles", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(finalNote, latestNote)),
      Story.when(replace(draftNote, finalNote)),
      Story.rejected(
        new ReplacementIsReplaced({ taskId: homepage, noteId: finalNote, replacedBy: latestNote }),
      ),
      Story.when(replace(latestNote, finalNote)),
      Story.rejected(
        new ReplacementIsReplaced({ taskId: homepage, noteId: finalNote, replacedBy: latestNote }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets a chain form over time", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draftNote, finalNote)),
      Story.when(replace(finalNote, latestNote)),
      Story.then(anasWebsite, replaced(finalNote, latestNote)),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes.map((n) => n.replacedBy)).toEqual([finalNote, latestNote, null]);
      }),
    ),
  );

  it.effect("rejects a missing task or project, and another user's space", () =>
    story(
      ...homepageNotes,
      Story.when(
        new ReplaceNote({
          ...cites,
          ...at,
          taskId: missingTask,
          noteId: draftNote,
          replacedBy: finalNote,
        }),
      ),
      Story.rejected(new NoSuchTask({ taskId: missingTask })),
      Story.when(
        new ReplaceNote({
          ...cites,
          spaceId: ana,
          projectId: shop,
          taskId: homepage,
          noteId: draftNote,
          replacedBy: finalNote,
        }),
      ),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(replace(draftNote, finalNote)),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("replacedBy on FYIs", () => {
  it.effect("shows on an open FYI in OpenFyis and TaskContext", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      Story.given(
        PeopleDirectory.ref(ana),
        new PersonCreated({ ...cites, personId: carla, name: "Carla", actor }),
      ),
      ...homepageNotes,
      Story.given(
        anasWebsite,
        new FyiAdded({
          ...cites,
          taskId: homepage,
          noteId: fyiNote,
          body: "Copy is final",
          to: [carla],
          actor,
        }),
      ),
      Story.when(replace(fyiNote, finalNote)),
      Story.then(anasWebsite, replaced(fyiNote, finalNote)),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.openFyis).toMatchObject([{ noteId: fyiNote, replacedBy: finalNote }]);
      }),
      Story.query(OpenFyis, { personId: carla }, (result) => {
        expect(result.fyis).toMatchObject([{ noteId: fyiNote, replacedBy: finalNote }]);
      }),
    ),
  );
});

describe("Note", () => {
  it("decodes a note stored before replacing, with replacedBy null", () => {
    const stored = {
      noteId: oldNote,
      body: "Written before notes could be replaced",
      late: false,
      attachments: [],
      fyi: null,
    };
    expect(Schema.decodeUnknownSync(Note)(stored)).toEqual({ ...stored, replacedBy: null });
    const project = Schema.decodeUnknownSync(Schema.toCodecJson(ProjectState))({
      _tag: "Active",
      name: "Website",
      sections: [],
      tasks: [
        {
          taskId: oldTask,
          title: "Old task",
          description: "",
          status: "open",
          level: "untriaged",
          sectionId: null,
          parentId: null,
          requestedBy: [],
          waitingOn: [],
          blockedBy: [],
          followUpOf: [],
          relatesTo: [],
          notes: [stored],
        },
      ],
    });
    expect(project._tag === "Active" ? project.tasks[0]?.notes[0]?.replacedBy : "unborn").toBe(
      null,
    );
  });
});
