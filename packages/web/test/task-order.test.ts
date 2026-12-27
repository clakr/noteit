import type { Outline } from "@noteit/domain/project/project-outline.query";
import type { PriorityLevel } from "@noteit/domain/task/priority-level";
import type { TaskStatus } from "@noteit/domain/task/task-status";
import { TaskId } from "@noteit/domain/task/task.id";
import { describe, expect, it } from "vitest";
import { subtasksOf, topLevelTasks } from "../src/task-order.ts";

type OutlineTask = (typeof Outline.Type)["tasks"][number];

const ids = new Map<string, TaskId>();
const idOf = (title: string): TaskId => {
  const known = ids.get(title);
  if (known !== undefined) return known;
  const id = TaskId.make(`00000000-0000-4000-8000-${String(ids.size).padStart(12, "0")}`);
  ids.set(title, id);
  return id;
};

const task = (
  title: string,
  details: {
    status?: TaskStatus;
    priority?: PriorityLevel;
    parent?: string;
    blockedBy?: ReadonlyArray<string>;
    waiting?: boolean;
  } = {},
): OutlineTask => ({
  id: idOf(title),
  title,
  status: details.status ?? "open",
  priority: details.priority ?? "p2",
  sectionId: null,
  parentId: details.parent === undefined ? null : idOf(details.parent),
  requestedBy: [],
  waitingOn:
    details.waiting === true ? [{ on: { _tag: "Text", text: "A reply" }, followUpOn: null }] : [],
  blockedBy: (details.blockedBy ?? []).map(idOf),
  followUpOf: [],
  relatesTo: [],
  revisitOn: null,
});

const titles = (tasks: ReadonlyArray<OutlineTask>) => tasks.map((each) => each.title);

describe("topLevelTasks", () => {
  it("puts in progress first, then ready, then waiting on, then blocked", () => {
    const tasks = [
      task("Blocked", { blockedBy: ["Blocker"] }),
      task("Waiting", { waiting: true }),
      task("Ready"),
      task("Started", { status: "in progress" }),
      task("Blocker", { status: "in progress", parent: "Started" }),
    ];
    expect(titles(topLevelTasks(tasks))).toEqual(["Started", "Ready", "Waiting", "Blocked"]);
  });

  it("counts a task that is both blocked and waiting as blocked, and an in-progress one as in progress", () => {
    const tasks = [
      task("Blocked and waiting", { blockedBy: ["Blocker"], waiting: true }),
      task("Waiting", { waiting: true }),
      task("Forced start", { status: "in progress", blockedBy: ["Blocker"] }),
      task("Blocker", { parent: "Waiting" }),
    ];
    expect(titles(topLevelTasks(tasks))).toEqual([
      "Forced start",
      "Waiting",
      "Blocked and waiting",
    ]);
  });

  it("stops counting a completed blocker", () => {
    const tasks = [
      task("Was blocked", { blockedBy: ["Done blocker"] }),
      task("Waiting", { waiting: true }),
      task("Done blocker", { status: "completed", parent: "Waiting" }),
    ];
    expect(titles(topLevelTasks(tasks))).toEqual(["Was blocked", "Waiting"]);
  });

  it("orders a group by priority, with untriaged after every level", () => {
    const tasks = [
      task("Untriaged", { priority: "untriaged" }),
      task("Low", { priority: "p3" }),
      task("High", { priority: "p1" }),
      task("Middle", { priority: "p2" }),
    ];
    expect(titles(topLevelTasks(tasks))).toEqual(["High", "Middle", "Low", "Untriaged"]);
  });

  it("keeps creation order between tasks of the same group and priority", () => {
    const tasks = [task("First"), task("Second"), task("Third")];
    expect(titles(topLevelTasks(tasks))).toEqual(["First", "Second", "Third"]);
  });

  it("leaves out completed tasks and subtasks", () => {
    const tasks = [
      task("Done", { status: "completed" }),
      task("Parent"),
      task("Child", { parent: "Parent" }),
    ];
    expect(titles(topLevelTasks(tasks))).toEqual(["Parent"]);
  });
});

describe("subtasksOf", () => {
  it("lists a task's direct subtasks in the same order, with completed ones last", () => {
    const tasks = [
      task("Parent"),
      task("Done", { status: "completed", parent: "Parent", priority: "p1" }),
      task("Blocked", { parent: "Parent", blockedBy: ["Ready"] }),
      task("Ready", { parent: "Parent" }),
      task("Grandchild", { parent: "Ready" }),
      task("Started", { status: "in progress", parent: "Parent" }),
    ];
    expect(titles(subtasksOf(tasks, idOf("Parent")))).toEqual([
      "Started",
      "Ready",
      "Blocked",
      "Done",
    ]);
  });
});
