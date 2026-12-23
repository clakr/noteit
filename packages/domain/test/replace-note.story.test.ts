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
import { PersonId } from "../src/people/person.id.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectState } from "../src/project/project.aggregate.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { SourceId } from "../src/source/source.id.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasWebsite,
  ben,
  benInClaudeCode,
  cites,
  citing,
  shop,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInClaudeCode;
const homepage = TaskId.make("t-homepage");
const footer = TaskId.make("t-footer");
const draft = NoteId.make("n-draft");
const final = NoteId.make("n-final");
const latest = NoteId.make("n-latest");
const onFooter = NoteId.make("n-on-footer");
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
    noteAdded(draft, "Hero copy draft"),
    noteAdded(final, "Hero copy final"),
    noteAdded(latest, "Hero copy after the client call"),
    noteAdded(onFooter, "Footer links", footer),
  ),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

describe("ReplaceNote", () => {
  it.effect("marks a note as replaced by another, keeping its body", () =>
    story(
      ...homepageNotes,
      Story.when(replace(draft, final)),
      Story.then(anasWebsite, replaced(draft, final)),
      Story.query(TaskNotes, onHomepage, (result) => {
        expect(result.notes.slice(0, 2)).toEqual([
          {
            noteId: draft,
            body: "Hero copy draft",
            late: false,
            attachments: [],
            fyi: null,
            replacedBy: final,
            addedAt: storyStart,
            editedAt: null,
          },
          {
            noteId: final,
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
      Story.query(TaskContext, onHomepage, (context) => {
        expect(context.notes[0]?.replacedBy).toBe(final);
      }),
      Story.query(TaskActivityLog, onHomepage, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          actor,
          outcome: {
            _tag: "Applied",
            event: { _tag: "NoteReplaced", taskId: homepage, noteId: draft, replacedBy: final },
          },
        });
      }),
    ),
  );

  it.effect("records nothing when the note is already replaced by the same note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draft, final)),
      Story.when(replace(draft, final)),
      Story.then(anasWebsite),
    ),
  );

  it.effect("checks the citation even when the note is already replaced by the same note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draft, final)),
      Story.provide(CitedSource, null),
      Story.when(
        new ReplaceNote({
          ...onHomepage,
          noteId: draft,
          replacedBy: final,
          source: { sourceId: SourceId.make("s-unknown") },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: SourceId.make("s-unknown") })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("flags a replacement on a completed task as a late note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: homepage, actor })),
      Story.when(replace(draft, final)),
      Story.then(
        anasWebsite,
        new NoteReplaced({
          ...cites,
          taskId: homepage,
          noteId: draft,
          replacedBy: final,
          late: true,
          actor,
        }),
      ),
      Story.query(TaskActivityLog, onHomepage, (page) => {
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
      Story.when(replace(NoteId.make("n-missing"), final)),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: NoteId.make("n-missing") })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a replacement that is missing or on another task", () =>
    story(
      ...homepageNotes,
      Story.when(replace(draft, NoteId.make("n-missing"))),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: NoteId.make("n-missing") })),
      Story.when(replace(draft, onFooter)),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: onFooter })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a note replacing itself", () =>
    story(
      ...homepageNotes,
      Story.when(replace(draft, draft)),
      Story.rejected(new NoteReplacesItself({ taskId: homepage, noteId: draft })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a note already replaced by a different note", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draft, final)),
      Story.when(replace(draft, latest)),
      Story.rejected(
        new NoteAlreadyReplaced({ taskId: homepage, noteId: draft, replacedBy: final }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a replacement that is itself replaced, which also prevents cycles", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(final, latest)),
      Story.when(replace(draft, final)),
      Story.rejected(
        new ReplacementIsReplaced({ taskId: homepage, noteId: final, replacedBy: latest }),
      ),
      Story.when(replace(latest, final)),
      Story.rejected(
        new ReplacementIsReplaced({ taskId: homepage, noteId: final, replacedBy: latest }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets a chain form over time", () =>
    story(
      ...homepageNotes,
      Story.given(anasWebsite, replaced(draft, final)),
      Story.when(replace(final, latest)),
      Story.then(anasWebsite, replaced(final, latest)),
      Story.query(TaskNotes, onHomepage, (result) => {
        expect(result.notes.map((n) => n.replacedBy)).toEqual([final, latest, null]);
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
          taskId: TaskId.make("t-missing"),
          noteId: draft,
          replacedBy: final,
        }),
      ),
      Story.rejected(new NoSuchTask({ taskId: TaskId.make("t-missing") })),
      Story.when(
        new ReplaceNote({
          ...cites,
          spaceId: ana,
          projectId: shop,
          taskId: homepage,
          noteId: draft,
          replacedBy: final,
        }),
      ),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(replace(draft, final)),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("replacedBy on FYIs", () => {
  const carla = PersonId.make("pe-carla");

  const fyi = NoteId.make("n-fyi");

  it.effect("shows on an open FYI in OpenFyis and TaskContext", () =>
    story(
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
          noteId: fyi,
          body: "Copy is final",
          to: [carla],
          actor,
        }),
      ),
      Story.when(replace(fyi, final)),
      Story.then(anasWebsite, replaced(fyi, final)),
      Story.query(TaskContext, onHomepage, (context) => {
        expect(context.openFyis).toMatchObject([{ noteId: fyi, replacedBy: final }]);
      }),
      Story.query(OpenFyis, { spaceId: ana, personId: carla }, (result) => {
        expect(result.fyis).toMatchObject([{ noteId: fyi, replacedBy: final }]);
      }),
    ),
  );
});

describe("Note", () => {
  it("decodes a note stored before replacing, with replacedBy null", () => {
    const stored = {
      noteId: "n-old",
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
          taskId: "t-old",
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
