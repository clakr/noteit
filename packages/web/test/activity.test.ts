import type { ShownActivityEntry } from "@noteit/domain/activity/task-activity-log.query";
import { LabelId } from "@noteit/domain/label/label.id";
import { NoteId } from "@noteit/domain/note/note.id";
import type { ShownNote } from "@noteit/domain/note/shown-note";
import { Project } from "@noteit/domain/project/project.aggregate";
import { TaskId } from "@noteit/domain/task/task.id";
import { UserId } from "@noteit/domain/user/user.id";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import {
  activityLines,
  completionWithLaterLines,
  LoggedEvent,
  shownToReach,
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
  activityLines(events.map(applied), { taskId, knownTitles: new Map(), notes, outcome: null });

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

describe("activityLines labels", () => {
  const bug = LabelId.make("6f0d8f0e-3a55-4a0e-8f0b-0c5a1f6f7a01");
  const needsInfo = LabelId.make("6f0d8f0e-3a55-4a0e-8f0b-0c5a1f6f7a02");
  const ready = LabelId.make("6f0d8f0e-3a55-4a0e-8f0b-0c5a1f6f7a03");

  it("says which label was added, removed or replaced, by its name at the time", () => {
    const lines = linesOf(
      [
        created,
        { _tag: "LabelAdded", taskId, labelId: bug, name: "Bug" },
        { _tag: "LabelRemoved", taskId, labelId: bug, name: "Bug" },
        {
          _tag: "LabelAdded",
          taskId,
          labelId: ready,
          name: "ready-for-agent",
          replaced: { labelId: needsInfo, name: "needs-info" },
        },
      ],
      [],
    );
    expect(lines.map((line) => line.text)).toEqual([
      ["Label replaced: needs-info → ready-for-agent"],
      ["Label removed: Bug"],
      ["Label added: Bug"],
      ["Created"],
    ]);
  });
});

describe("completionWithLaterLines", () => {
  const completed: Event = { _tag: "TaskCompleted", taskId };
  const reopened: Event = { _tag: "TaskReopened", taskId };
  const added: Event = { _tag: "NoteAdded", taskId, noteId: palette, body: "Use red" };
  const found = (events: ReadonlyArray<Event>) =>
    Option.getOrNull(completionWithLaterLines(linesOf(events, [])));

  it("finds the current completion when something came after it", () => {
    expect(found([created, completed, added])).toBe("1");
    expect(found([created, completed, reopened, completed, added, added])).toBe("3");
  });

  it("finds nothing when the completion is the latest line or the task isn't completed", () => {
    expect(found([created, added])).toBeNull();
    expect(found([created, added, completed])).toBeNull();
    expect(found([created, completed, added, reopened])).toBeNull();
    expect(found([created, completed, added, reopened, completed])).toBeNull();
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
      { text: "Use the blue palette", previous: "Use the red palette" },
      { text: "Three pages", previous: "Two pages" },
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
