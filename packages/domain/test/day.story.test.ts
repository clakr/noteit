import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import type { Actor } from "../src/current-actor.context.ts";
import * as DateTime from "effect/DateTime";
import { ActiveDays } from "../src/day/active-days.query.ts";
import { Day } from "../src/day/day.query.ts";
import { FyiAdded } from "../src/note/add-fyi.command.ts";
import { NoteAdded } from "../src/note/add-note.command.ts";
import { NoteEdited } from "../src/note/edit-note.command.ts";
import type { NoteId } from "../src/note/note.id.ts";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { ProjectRenamed } from "../src/project/rename-project.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskRetitled } from "../src/task/edit-task.command.ts";
import { TaskReopened } from "../src/task/reopen-task.command.ts";
import type { TaskId } from "../src/task/task.id.ts";
import {
  anaInClaudeCode,
  anaInOpenCode,
  anasShop,
  anasWebsite,
  bensWebsite,
  benInClaudeCode,
  carla,
  cart,
  checkout,
  cites,
  evidence,
  footer,
  fyiNote,
  hero,
  homepage,
  note2,
  shop,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInClaudeCode;
const berlin = DateTime.zoneMakeNamedUnsafe("Europe/Berlin");
const newYork = DateTime.zoneMakeNamedUnsafe("America/New_York");
const utc = DateTime.zoneMakeNamedUnsafe("UTC");

const asAna = Story.provide(CurrentActor, actor);
const shopCreated = new ProjectCreated({ ...cites, name: "Shop", actor });

const created = (taskId: TaskId, title: string, by: Actor = actor) =>
  new TaskCreated({
    ...cites,
    taskId,
    title,
    description: "",
    sectionId: null,
    parentId: null,
    actor: by,
  });
const completed = (taskId: TaskId) =>
  new TaskCompleted({ resolution: "done", ...cites, taskId, actor });
const reopened = (taskId: TaskId) => new TaskReopened({ ...cites, taskId, actor });
const noteAdded = (taskId: TaskId, noteId: NoteId, body: string, late = false) =>
  new NoteAdded({ ...cites, taskId, noteId, body, ...(late ? { late: true } : {}), actor });

const iso = (at: DateTime.Utc) => DateTime.formatIso(at);
const timesOf = (entries: ReadonlyArray<{ taskId: TaskId; at: DateTime.Utc }>) =>
  entries.map(({ taskId, at }) => ({ taskId, at: iso(at) }));

describe("Day", () => {
  it.effect("puts each write from every project in its own list, newest first", () =>
    story(
      asAna,
      Story.clock("2026-02-10T08:00:00.000Z"),
      Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage")),
      Story.clock("2026-02-10T09:00:00.000Z"),
      Story.given(anasShop, shopCreated, created(cart, "Cart")),
      Story.clock("2026-02-10T10:00:00.000Z"),
      Story.given(anasWebsite, noteAdded(homepage, evidence, "Hero copy")),
      Story.clock("2026-02-10T11:00:00.000Z"),
      Story.given(anasShop, completed(cart)),
      Story.clock("2026-02-10T12:00:00.000Z"),
      Story.given(anasWebsite, created(hero, "Hero", anaInOpenCode)),
      Story.given(
        bensWebsite,
        new ProjectCreated({ ...cites, name: "Ben's site", actor: benInClaudeCode }),
        created(checkout, "Ben's checkout", benInClaudeCode),
      ),
      Story.clock("2026-02-11T09:00:00.000Z"),
      Story.given(anasWebsite, created(footer, "Footer")),
      Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
        expect(day.tasksCreated.map((entry) => ({ ...entry, at: iso(entry.at) }))).toEqual([
          {
            taskId: hero,
            title: "Hero",
            projectId: website,
            projectName: "Website",
            status: "open",
            at: "2026-02-10T12:00:00.000Z",
          },
          {
            taskId: cart,
            title: "Cart",
            projectId: shop,
            projectName: "Shop",
            status: "completed",
            at: "2026-02-10T09:00:00.000Z",
          },
          {
            taskId: homepage,
            title: "Homepage",
            projectId: website,
            projectName: "Website",
            status: "open",
            at: "2026-02-10T08:00:00.000Z",
          },
        ]);
        expect(day.tasksCompleted.map((entry) => ({ ...entry, at: iso(entry.at) }))).toEqual([
          {
            taskId: cart,
            title: "Cart",
            projectId: shop,
            projectName: "Shop",
            status: "completed",
            resolution: "done",
            at: "2026-02-10T11:00:00.000Z",
          },
        ]);
        expect(day.notesAdded.map((entry) => ({ ...entry, at: iso(entry.at) }))).toEqual([
          {
            taskId: homepage,
            title: "Homepage",
            projectId: website,
            projectName: "Website",
            noteId: evidence,
            body: "Hero copy",
            at: "2026-02-10T10:00:00.000Z",
          },
        ]);
      }),
      Story.query(Day, { on: "2026-02-11", timeZone: berlin }, (day) => {
        expect(timesOf(day.tasksCreated)).toEqual([
          { taskId: footer, at: "2026-02-11T09:00:00.000Z" },
        ]);
        expect(day.tasksCompleted).toEqual([]);
        expect(day.notesAdded).toEqual([]);
      }),
      Story.query(
        Day,
        { on: "2026-02-12", timeZone: berlin },
        {
          tasksCreated: [],
          tasksCompleted: [],
          notesAdded: [],
        },
      ),
    ),
  );

  it.effect("lists a task created and completed on the same day in both lists", () =>
    story(
      asAna,
      Story.clock("2026-02-10T08:00:00.000Z"),
      Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage")),
      Story.clock("2026-02-10T16:00:00.000Z"),
      Story.given(anasWebsite, completed(homepage)),
      Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
        expect(timesOf(day.tasksCreated)).toEqual([
          { taskId: homepage, at: "2026-02-10T08:00:00.000Z" },
        ]);
        expect(timesOf(day.tasksCompleted)).toEqual([
          { taskId: homepage, at: "2026-02-10T16:00:00.000Z" },
        ]);
      }),
    ),
  );

  it.effect(
    "keeps every completion recorded that day after a reopen, each with the task's status now",
    () =>
      story(
        asAna,
        Story.clock("2026-02-10T08:00:00.000Z"),
        Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage")),
        Story.clock("2026-02-10T09:00:00.000Z"),
        Story.given(anasWebsite, completed(homepage)),
        Story.clock("2026-02-10T10:00:00.000Z"),
        Story.given(anasWebsite, reopened(homepage)),
        Story.clock("2026-02-10T11:00:00.000Z"),
        Story.given(anasWebsite, completed(homepage)),
        Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
          expect(
            day.tasksCompleted.map(({ taskId, status, at }) => ({ taskId, status, at: iso(at) })),
          ).toEqual([
            { taskId: homepage, status: "completed", at: "2026-02-10T11:00:00.000Z" },
            { taskId: homepage, status: "completed", at: "2026-02-10T09:00:00.000Z" },
          ]);
        }),
        Story.clock("2026-02-12T08:00:00.000Z"),
        Story.given(anasWebsite, reopened(homepage)),
        Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
          expect(day.tasksCompleted.map(({ status }) => status)).toEqual(["open", "open"]);
        }),
        Story.query(Day, { on: "2026-02-12", timeZone: berlin }, (day) => {
          expect(day.tasksCompleted).toEqual([]);
        }),
      ),
  );

  it.effect("counts a note on the day it was added only, FYIs and late notes included", () =>
    story(
      asAna,
      Story.clock("2026-02-10T08:00:00.000Z"),
      Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage"), completed(homepage)),
      Story.clock("2026-02-10T09:00:00.000Z"),
      Story.given(anasWebsite, noteAdded(homepage, evidence, "Shipped hero copy", true)),
      Story.clock("2026-02-12T09:00:00.000Z"),
      Story.given(
        anasWebsite,
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: evidence,
          body: "Shipped the hero copy",
          previousBody: "Shipped hero copy",
          late: true,
          actor,
        }),
        new FyiAdded({
          ...cites,
          taskId: homepage,
          noteId: fyiNote,
          body: "Carla, the hero is live",
          to: [carla],
          late: true,
          actor,
        }),
      ),
      Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
        expect(day.notesAdded.map(({ noteId, body }) => ({ noteId, body }))).toEqual([
          { noteId: evidence, body: "Shipped the hero copy" },
        ]);
      }),
      Story.query(Day, { on: "2026-02-12", timeZone: berlin }, (day) => {
        expect(day.notesAdded.map(({ noteId, body }) => ({ noteId, body }))).toEqual([
          { noteId: fyiNote, body: "Carla, the hero is live" },
        ]);
      }),
    ),
  );

  it.effect("puts a write on the day it was in the given timezone, up to local midnight", () =>
    story(
      asAna,
      Story.clock("2026-02-10T22:59:59.999Z"),
      Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage")),
      Story.clock("2026-02-10T23:00:00.000Z"),
      Story.given(anasWebsite, created(footer, "Footer")),
      Story.clock("2026-02-11T04:59:59.999Z"),
      Story.given(anasWebsite, created(checkout, "Checkout")),
      Story.clock("2026-02-11T05:00:00.000Z"),
      Story.given(anasWebsite, created(hero, "Hero")),
      Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
        expect(timesOf(day.tasksCreated)).toEqual([
          { taskId: homepage, at: "2026-02-10T22:59:59.999Z" },
        ]);
      }),
      Story.query(Day, { on: "2026-02-11", timeZone: berlin }, (day) => {
        expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([hero, checkout, footer]);
      }),
      Story.query(Day, { on: "2026-02-10", timeZone: newYork }, (day) => {
        expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([checkout, footer, homepage]);
      }),
      Story.query(Day, { on: "2026-02-11", timeZone: newYork }, (day) => {
        expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([hero]);
      }),
      Story.query(Day, { on: "2026-02-10", timeZone: utc }, (day) => {
        expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([footer, homepage]);
      }),
    ),
  );

  it.effect(
    "puts writes around the switch to summer time on their local days, the 23-hour day included",
    () =>
      story(
        asAna,
        Story.clock("2026-03-28T22:59:59.999Z"),
        Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage")),
        Story.clock("2026-03-28T23:00:00.000Z"),
        Story.given(anasWebsite, created(footer, "Footer")),
        Story.clock("2026-03-29T21:59:59.999Z"),
        Story.given(anasWebsite, created(checkout, "Checkout")),
        Story.clock("2026-03-29T22:00:00.000Z"),
        Story.given(anasWebsite, created(hero, "Hero")),
        Story.query(Day, { on: "2026-03-28", timeZone: berlin }, (day) => {
          expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([homepage]);
        }),
        Story.query(Day, { on: "2026-03-29", timeZone: berlin }, (day) => {
          expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([checkout, footer]);
        }),
        Story.query(Day, { on: "2026-03-30", timeZone: berlin }, (day) => {
          expect(day.tasksCreated.map(({ taskId }) => taskId)).toEqual([hero]);
        }),
        Story.query(
          ActiveDays,
          { month: "2026-03", timeZone: berlin },
          { days: ["2026-03-28", "2026-03-29", "2026-03-30"] },
        ),
      ),
  );

  it.effect("shows titles, project names and note bodies as they are now", () =>
    story(
      asAna,
      Story.clock("2026-02-10T08:00:00.000Z"),
      Story.given(
        anasWebsite,
        websiteCreated,
        created(homepage, "Homepage"),
        noteAdded(homepage, note2, "Draft copy"),
        completed(homepage),
      ),
      Story.clock("2026-02-11T08:00:00.000Z"),
      Story.given(
        anasWebsite,
        new ProjectRenamed({ ...cites, name: "Marketing site", actor }),
        new TaskRetitled({ ...cites, taskId: homepage, title: "Landing page", actor }),
        new NoteEdited({
          ...cites,
          taskId: homepage,
          noteId: note2,
          body: "Final copy",
          previousBody: "Draft copy",
          actor,
        }),
      ),
      Story.query(Day, { on: "2026-02-10", timeZone: berlin }, (day) => {
        const named = ({ title, projectName }: { title: string; projectName: string }) => ({
          title,
          projectName,
        });
        expect(day.tasksCreated.map(named)).toEqual([
          { title: "Landing page", projectName: "Marketing site" },
        ]);
        expect(day.tasksCompleted.map(named)).toEqual([
          { title: "Landing page", projectName: "Marketing site" },
        ]);
        expect(day.notesAdded.map((note) => ({ ...named(note), body: note.body }))).toEqual([
          { title: "Landing page", projectName: "Marketing site", body: "Final copy" },
        ]);
      }),
    ),
  );
});

describe("ActiveDays", () => {
  it.effect("lists the days of the month with a write, by local day, at the month's edges", () =>
    story(
      asAna,
      Story.clock("2026-01-31T11:00:00.000Z"),
      Story.given(anasWebsite, websiteCreated, created(homepage, "Homepage")),
      Story.clock("2026-01-31T23:30:00.000Z"),
      Story.given(anasWebsite, created(footer, "Footer")),
      Story.clock("2026-02-14T09:00:00.000Z"),
      Story.given(anasWebsite, noteAdded(footer, evidence, "Footer links")),
      Story.clock("2026-02-14T15:00:00.000Z"),
      Story.given(anasWebsite, completed(footer)),
      Story.clock("2026-02-28T22:30:00.000Z"),
      Story.given(anasWebsite, completed(homepage)),
      Story.clock("2026-02-28T23:30:00.000Z"),
      Story.given(anasWebsite, created(checkout, "Checkout")),
      Story.query(
        ActiveDays,
        { month: "2026-02", timeZone: berlin },
        {
          days: ["2026-02-01", "2026-02-14", "2026-02-28"],
        },
      ),
      Story.query(ActiveDays, { month: "2026-01", timeZone: berlin }, { days: ["2026-01-31"] }),
      Story.query(ActiveDays, { month: "2026-03", timeZone: berlin }, { days: ["2026-03-01"] }),
    ),
  );

  it.effect("puts a write in its local month when that differs from its UTC month", () =>
    story(
      asAna,
      Story.clock("2026-03-01T02:00:00.000Z"),
      Story.given(anasShop, shopCreated, created(cart, "Cart")),
      Story.query(ActiveDays, { month: "2026-02", timeZone: newYork }, { days: ["2026-02-28"] }),
      Story.query(ActiveDays, { month: "2026-03", timeZone: newYork }, { days: [] }),
      Story.query(ActiveDays, { month: "2026-03", timeZone: utc }, { days: ["2026-03-01"] }),
      Story.query(ActiveDays, { month: "2026-02", timeZone: utc }, { days: [] }),
    ),
  );

  it.effect("answers no days for a month with no writes", () =>
    story(asAna, Story.query(ActiveDays, { month: "2026-02", timeZone: berlin }, { days: [] })),
  );
});
