import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { AddFyi, FyiAdded } from "../src/note/add-fyi.command.ts";
import { NoteAdded } from "../src/note/add-note.command.ts";
import { NoSuchNote } from "../src/note/no-such-note.rejection.ts";
import { NoteAlreadyExists } from "../src/note/note-already-exists.rejection.ts";
import { OpenFyis } from "../src/note/open-fyis.query.ts";
import { FyiResolved, NotAnFyi, ResolveFyi } from "../src/note/resolve-fyi.command.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { NoSuchPerson } from "../src/people/no-such-person.rejection.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  carla,
  checkout,
  cites,
  citing,
  copyNote,
  dan,
  eve,
  homepage,
  indexed,
  launchNote,
  plainNote,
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
const anasPeople = PeopleDirectory.ref(ana);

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

const homepageWithPeople = [
  Story.given(
    anasPeople,
    new PersonCreated({ ...cites, personId: carla, name: "Carla Diaz", actor }),
    new PersonCreated({ ...cites, personId: dan, name: "Dan Ito", actor }),
  ),
  Story.given(anasWebsite, websiteCreated, created(homepage)),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(KnownPeople, [carla, dan]),
] as const;

const copyFyi = new FyiAdded({
  ...cites,
  taskId: homepage,
  noteId: copyNote,
  body: "The hero copy is final",
  to: [carla, dan],
  actor,
});

describe("AddFyi", () => {
  it.effect("writes an open FYI to one or more people", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageWithPeople,
      Story.when(
        new AddFyi({
          ...cites,
          ...onHomepage,
          noteId: copyNote,
          body: "The hero copy is final",
          to: [carla, dan],
        }),
      ),
      Story.then(anasWebsite, copyFyi),
      Story.query(
        TaskNotes,
        { taskId: homepage },
        {
          notes: [
            {
              noteId: copyNote,
              body: "The hero copy is final",
              late: false,
              attachments: [],
              fyi: { to: [carla, dan], status: "open" },
              replacedBy: null,
              addedAt: storyStart,
              editedAt: null,
            },
          ],
        },
      ),
    ),
  );

  it.effect("addresses each person once", () =>
    story(
      ...homepageWithPeople,
      Story.when(
        new AddFyi({
          ...cites,
          ...onHomepage,
          noteId: copyNote,
          body: "Final",
          to: [carla, carla],
        }),
      ),
      Story.then(
        anasWebsite,
        new FyiAdded({
          ...cites,
          taskId: homepage,
          noteId: copyNote,
          body: "Final",
          to: [carla],
          actor,
        }),
      ),
    ),
  );

  it.effect("flags an FYI on a completed task as a late note", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(
        new AddFyi({ ...cites, ...onHomepage, noteId: copyNote, body: "Shipped", to: [carla] }),
      ),
      Story.then(
        anasWebsite,
        new FyiAdded({
          ...cites,
          taskId: homepage,
          noteId: copyNote,
          body: "Shipped",
          to: [carla],
          late: true,
          actor,
        }),
      ),
    ),
  );

  it.effect("rejects a person not in the directory, a taken note id and another user", () =>
    story(
      ...homepageWithPeople,
      Story.when(
        new AddFyi({ ...cites, ...onHomepage, noteId: copyNote, body: "Final", to: [carla, eve] }),
      ),
      Story.rejected(new NoSuchPerson({ personId: eve })),
      Story.given(anasWebsite, copyFyi),
      Story.when(
        new AddFyi({ ...cites, ...onHomepage, noteId: copyNote, body: "Again", to: [carla] }),
      ),
      Story.rejected(new NoteAlreadyExists({ noteId: copyNote })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(
        new AddFyi({ ...cites, ...onHomepage, noteId: launchNote, body: "Planted", to: [carla] }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("ResolveFyi", () => {
  it.effect("resolves an FYI once its people have been told", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageWithPeople,
      Story.given(anasWebsite, copyFyi),
      Story.when(
        new ResolveFyi({ ...cites, ...onHomepage, noteId: copyNote, reason: "Told them" }),
      ),
      Story.then(
        anasWebsite,
        new FyiResolved({
          ...cites,
          taskId: homepage,
          noteId: copyNote,
          actor,
          reason: "Told them",
        }),
      ),
      Story.query(TaskNotes, { taskId: homepage }, (result) => {
        expect(result.notes[0]?.fyi).toEqual({ to: [carla, dan], status: "resolved" });
      }),
      Story.when(new ResolveFyi({ ...cites, ...onHomepage, noteId: copyNote })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("flags a resolution on a completed task as a late note", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        copyFyi,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new ResolveFyi({ ...cites, ...onHomepage, noteId: copyNote })),
      Story.then(
        anasWebsite,
        new FyiResolved({ ...cites, taskId: homepage, noteId: copyNote, late: true, actor }),
      ),
    ),
  );

  it.effect("rejects a plain note, a missing note and another user", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        copyFyi,
        new NoteAdded({
          ...cites,
          taskId: homepage,
          noteId: plainNote,
          body: "Just a note",
          actor,
        }),
      ),
      Story.when(new ResolveFyi({ ...cites, ...onHomepage, noteId: plainNote })),
      Story.rejected(new NotAnFyi({ noteId: plainNote })),
      Story.when(new ResolveFyi({ ...cites, ...onHomepage, noteId: launchNote })),
      Story.rejected(new NoSuchNote({ taskId: homepage, noteId: launchNote })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new ResolveFyi({ ...cites, ...onHomepage, noteId: copyNote })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("OpenFyis", () => {
  const fyisAcrossProjects = [
    ...homepageWithPeople,
    Story.given(
      anasWebsite,
      copyFyi,
      new FyiAdded({
        ...cites,
        taskId: homepage,
        noteId: launchNote,
        body: "Launch moved",
        to: [dan],
        actor,
      }),
    ),
    Story.given(
      anasShop,
      new ProjectCreated({ ...cites, name: "Shop", actor }),
      created(checkout),
      new FyiAdded({
        ...cites,
        taskId: checkout,
        noteId: copyNote,
        body: "Checkout live",
        to: [carla],
        actor,
      }),
      new TaskCompleted({ resolution: "done", ...cites, taskId: checkout, actor }),
      new FyiAdded({
        ...cites,
        taskId: checkout,
        noteId: launchNote,
        body: "Refunds too",
        to: [carla],
        late: true,
        actor,
      }),
    ),
  ] as const;

  it.effect("lists a person's open FYIs across projects, leaving out resolved ones", () =>
    story(
      ...fyisAcrossProjects,
      Story.given(
        anasShop,
        new FyiResolved({ ...cites, taskId: checkout, noteId: copyNote, actor }),
      ),
      Story.query(
        OpenFyis,
        { personId: carla },
        {
          personId: carla,
          name: "Carla Diaz",
          fyis: [
            {
              projectId: website,
              taskId: homepage,
              taskTitle: homepage,
              taskStatus: "open",
              noteId: copyNote,
              body: "The hero copy is final",
              to: [carla, dan],
              late: false,
              replacedBy: null,
            },
            {
              projectId: shop,
              taskId: checkout,
              taskTitle: checkout,
              taskStatus: "completed",
              noteId: launchNote,
              body: "Refunds too",
              to: [carla],
              late: true,
              replacedBy: null,
            },
          ],
        },
      ),
      Story.query(OpenFyis, { personId: dan }, (result) => {
        expect(result.fyis.map((f) => f.noteId)).toEqual([copyNote, launchNote]);
      }),
    ),
  );

  it.effect("rejects a person not in the directory, and another user's space", () =>
    story(
      ...fyisAcrossProjects,
      Story.query(OpenFyis, { personId: eve }),
      Story.rejected(new NoSuchPerson({ personId: eve })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(OpenFyis, { personId: carla }),
      Story.rejected(new NoSuchPerson({ personId: carla })),
    ),
  );
});
