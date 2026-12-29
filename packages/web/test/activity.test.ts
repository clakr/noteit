import type { ShownActivityEntry } from "@noteit/domain/activity/task-activity-log.query";
import { NoteId } from "@noteit/domain/note/note.id";
import type { ShownNote } from "@noteit/domain/note/shown-note";
import { Project } from "@noteit/domain/project/project.aggregate";
import { SourceId } from "@noteit/domain/source/source.id";
import { TaskId } from "@noteit/domain/task/task.id";
import { UserId } from "@noteit/domain/user/user.id";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import {
  activityLines,
  citedRangeFormat,
  LoggedEvent,
  shownToReach,
  sourceChipOf,
} from "../src/activity.ts";

const notShownYet = ["ToAskAdded", "ToAskCleared"];

describe("activity", () => {
  it("decodes every Project event that lands in a task's log", () => {
    const taskEvents = Project.definition.events
      .filter((event) => "taskId" in event.fields)
      .map((event) => event.fields._tag.ast.literal);
    const decoded = LoggedEvent.members.map((member) => member.fields._tag.ast.literal);
    expect(taskEvents.length).toBeGreaterThan(0);
    expect(taskEvents.filter((tag) => !decoded.includes(tag)).toSorted()).toEqual(notShownYet);
  });
});

type Entry = typeof ShownActivityEntry.Type;
type Event = Extract<Entry["outcome"], { _tag: "Applied" }>["event"];

const taskId = TaskId.make("00000000-0000-4000-8000-000000000001");
const palette = NoteId.make("2b1c5a8e-0f7d-4e43-9a51-6c2d8e4f1a01");
const bluePalette = NoteId.make("2b1c5a8e-0f7d-4e43-9a51-6c2d8e4f1a02");
const forgotten = NoteId.make("2b1c5a8e-0f7d-4e43-9a51-6c2d8e4f1a03");

const applied = (event: Event): Entry => ({
  at: DateTime.makeUnsafe(Date.parse("2027-03-10T12:00:00Z")),
  commandId: null,
  actor: { userId: UserId.make("u-ana"), client: null },
  outcome: { _tag: "Applied", event },
});

const note = (noteId: NoteId, body: string, details: Partial<ShownNote> = {}): ShownNote => ({
  noteId,
  body,
  late: false,
  attachments: [],
  fyi: null,
  replacedBy: null,
  addedAt: null,
  editedAt: null,
  ...details,
});

const created: Event = {
  _tag: "TaskCreated",
  taskId,
  title: "Draw mockups",
  description: "",
  sectionId: null,
  parentId: null,
};

const linesOf = (events: ReadonlyArray<Event>, notes: ReadonlyArray<ShownNote>) =>
  activityLines(events.map(applied), { taskId, knownTitles: new Map(), notes });

describe("activityLines", () => {
  it("shows a note at its Note added or FYI added entry, and leaves entries for unknown notes as lines", () => {
    const red = note(palette, "Use the red palette");
    const blue = note(bluePalette, "Tell the client about blue", {
      fyi: { to: [], status: "open" },
    });
    const lines = linesOf(
      [
        created,
        { _tag: "NoteAdded", taskId, noteId: palette, body: "Use the red palette" },
        {
          _tag: "FyiAdded",
          taskId,
          noteId: bluePalette,
          body: "Tell the client about blue",
          to: [],
        },
        { _tag: "NoteAdded", taskId, noteId: forgotten, body: "Gone" },
      ],
      [red, blue],
    );
    expect(lines.map((line) => [line.text, line.note])).toEqual([
      [["Note added"], undefined],
      [["FYI added"], blue],
      [["Note added"], red],
      [["Created"], undefined],
    ]);
  });
});

describe("activityLines changes", () => {
  it("gives description and note edits their new and previous text", () => {
    const lines = linesOf(
      [
        created,
        {
          _tag: "TaskDescriptionEdited",
          taskId,
          description: "Three pages",
          previousDescription: "Two pages",
        },
        {
          _tag: "NoteEdited",
          taskId,
          noteId: palette,
          body: "Use the blue palette",
          previousBody: "Use the red palette",
        },
      ],
      [],
    );
    expect(lines.map((line) => line.change)).toEqual([
      { body: "Use the blue palette", previous: "Use the red palette" },
      { body: "Three pages", previous: "Two pages" },
      undefined,
    ]);
  });
});

describe("activityLines replacements", () => {
  it("names both notes of a replacement by the plain first line of their bodies, linking those with cards", () => {
    const red = note(
      palette,
      "**Use** the [red](https://example.com) palette for every page header and footer\nAnd the logo",
      { replacedBy: bluePalette },
    );
    const blue = note(bluePalette, "\n## Use blue\n\nEverywhere");
    const unseen = note(forgotten, "Not in the log", { replacedBy: bluePalette });
    const lines = linesOf(
      [
        created,
        { _tag: "NoteAdded", taskId, noteId: palette, body: red.body },
        { _tag: "NoteAdded", taskId, noteId: bluePalette, body: blue.body },
        { _tag: "NoteReplaced", taskId, noteId: palette, replacedBy: bluePalette },
        { _tag: "NoteReplaced", taskId, noteId: forgotten, replacedBy: bluePalette },
        {
          _tag: "NoteReplaced",
          taskId,
          noteId: NoteId.make("2b1c5a8e-0f7d-4e43-9a51-6c2d8e4f1a04"),
          replacedBy: bluePalette,
        },
      ],
      [red, blue, unseen],
    );
    const toBlue = ["“", { _tag: "NoteMention", noteId: bluePalette, excerpt: "Use blue" }, "”"];
    expect(lines.slice(0, 3).map((line) => line.text)).toEqual([
      ["Note replaced: ", "a note", " → ", ...toBlue],
      ["Note replaced: ", "a note", " → ", ...toBlue],
      [
        "Note replaced: ",
        "“",
        {
          _tag: "NoteMention",
          noteId: palette,
          excerpt: "Use the red palette for every page heade…",
        },
        "”",
        " → ",
        ...toBlue,
      ],
    ]);
  });
});

describe("shownToReach", () => {
  it("shows just enough entries to reach a note's card, never fewer than already shown", () => {
    const started: Event = { _tag: "TaskStarted", taskId };
    const lines = linesOf(
      [
        created,
        { _tag: "NoteAdded", taskId, noteId: palette, body: "Use the red palette" },
        ...Array.from({ length: 6 }, () => started),
        { _tag: "NoteAdded", taskId, noteId: bluePalette, body: "Use blue" },
      ],
      [note(palette, "Use the red palette"), note(bluePalette, "Use blue")],
    );
    expect(shownToReach(lines, 5, palette)).toBe(8);
    expect(shownToReach(lines, 5, bluePalette)).toBe(5);
    expect(shownToReach(lines, 9, palette)).toBe(9);
    expect(shownToReach(lines, 5, forgotten)).toBe(5);
  });
});

describe("activityLines empty excerpts", () => {
  it("names a note whose first line has no text as a plain note, without a link", () => {
    const picture = note(palette, "![](https://example.com/sketch.png)\nThe sketch", {
      replacedBy: bluePalette,
    });
    const blue = note(bluePalette, "Use blue");
    const lines = linesOf(
      [
        created,
        { _tag: "NoteAdded", taskId, noteId: palette, body: picture.body },
        { _tag: "NoteAdded", taskId, noteId: bluePalette, body: blue.body },
        { _tag: "NoteReplaced", taskId, noteId: palette, replacedBy: bluePalette },
      ],
      [picture, blue],
    );
    expect(lines[0]?.text).toEqual([
      "Note replaced: ",
      "a note",
      " → ",
      "“",
      { _tag: "NoteMention", noteId: bluePalette, excerpt: "Use blue" },
      "”",
    ]);
  });
});

describe("sourceChipOf", () => {
  const chat = SourceId.make("5d1f0a2c-3b4e-4c6d-8e9f-0a1b2c3d4e5f");
  const at = (iso: string) => DateTime.makeUnsafe(Date.parse(iso));
  const dates = new Intl.DateTimeFormat("en-US", { ...citedRangeFormat, timeZone: "UTC" });
  const cited = (range: { from?: DateTime.Utc; to?: DateTime.Utc }) =>
    sourceChipOf(
      { _tag: "Cited", sourceId: chat, name: "Client chat", kind: { _tag: "whatsapp" }, ...range },
      dates,
    );

  it("shows a cited source's kind and name, with its message range", () => {
    expect(cited({ from: at("2026-12-20T11:30:00Z"), to: at("2026-12-20T11:36:00Z") })).toEqual(
      Option.some({
        _tag: "Cited",
        kind: "whatsapp",
        name: "Client chat",
        range: Option.some("Dec 20, 11:30\u2009–\u200911:36\u202fAM"),
      }),
    );
  });

  it("shows the one time of a citation with only a start or only an end, and none without either", () => {
    const range = (chip: ReturnType<typeof cited>) =>
      Option.flatMap(chip, (shown) => (shown._tag === "Cited" ? shown.range : Option.none()));
    expect(range(cited({ from: at("2026-12-20T11:30:00Z") }))).toEqual(
      Option.some("Dec 20, 11:30 AM"),
    );
    expect(range(cited({ to: at("2026-12-21T09:05:00Z") }))).toEqual(
      Option.some("Dec 21, 9:05 AM"),
    );
    expect(range(cited({}))).toEqual(Option.none());
  });

  it("keeps free text from before sources plain, and shows nothing for a missing source or none", () => {
    expect(sourceChipOf({ _tag: "Relayed", text: "Phone call" }, dates)).toEqual(
      Option.some({ _tag: "Relayed", text: "Phone call" }),
    );
    expect(sourceChipOf({ _tag: "Missing", sourceId: chat }, dates)).toEqual(Option.none());
    expect(sourceChipOf(undefined, dates)).toEqual(Option.none());
  });
});
