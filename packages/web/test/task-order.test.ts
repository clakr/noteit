import type { PriorityLevel } from "@noteit/domain/task/priority-level";
import type { TaskStatus } from "@noteit/domain/task/task-status";
import { TaskId } from "@noteit/domain/task/task.id";
import * as Arr from "effect/Array";
import { describe, expect, it } from "vitest";
import { byWhatCanMoveNow, type OutlineTask, outlineTree } from "../src/task-order.ts";

const newOutline = () => {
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
  return { idOf, task };
};

const titles = (tasks: ReadonlyArray<OutlineTask>) => tasks.map((each) => each.title);

describe("outlineTree topLevel", () => {
  it("puts in progress first, then ready, then waiting on, then blocked", () => {
    const { task } = newOutline();
    const tasks = [
      task("Blocked", { blockedBy: ["Blocker"] }),
      task("Waiting", { waiting: true }),
      task("Ready"),
      task("Started", { status: "in progress" }),
      task("Blocker", { status: "in progress", parent: "Started" }),
    ];
    expect(titles(outlineTree(tasks).topLevel)).toEqual(["Started", "Ready", "Waiting", "Blocked"]);
  });

  it("counts a task that is both blocked and waiting as blocked, and an in-progress one as in progress", () => {
    const { task } = newOutline();
    const tasks = [
      task("Blocked and waiting", { blockedBy: ["Blocker"], waiting: true }),
      task("Waiting", { waiting: true }),
      task("Forced start", { status: "in progress", blockedBy: ["Blocker"] }),
      task("Blocker", { parent: "Waiting" }),
    ];
    expect(titles(outlineTree(tasks).topLevel)).toEqual([
      "Forced start",
      "Waiting",
      "Blocked and waiting",
    ]);
  });

  it("stops counting a completed blocker", () => {
    const { task } = newOutline();
    const tasks = [
      task("Was blocked", { blockedBy: ["Done blocker"] }),
      task("Waiting", { waiting: true }),
      task("Done blocker", { status: "completed", parent: "Waiting" }),
    ];
    expect(titles(outlineTree(tasks).topLevel)).toEqual(["Was blocked", "Waiting"]);
  });

  it("orders a group by priority, with untriaged after every level", () => {
    const { task } = newOutline();
    const tasks = [
      task("Untriaged", { priority: "untriaged" }),
      task("Low", { priority: "p3" }),
      task("High", { priority: "p1" }),
      task("Middle", { priority: "p2" }),
    ];
    expect(titles(outlineTree(tasks).topLevel)).toEqual(["High", "Middle", "Low", "Untriaged"]);
  });

  it("keeps creation order between tasks of the same group and priority", () => {
    const { task } = newOutline();
    const tasks = [task("First"), task("Second"), task("Third")];
    expect(titles(outlineTree(tasks).topLevel)).toEqual(["First", "Second", "Third"]);
  });

  it("leaves out completed tasks and subtasks", () => {
    const { task } = newOutline();
    const tasks = [
      task("Done", { status: "completed" }),
      task("Parent"),
      task("Child", { parent: "Parent" }),
    ];
    expect(titles(outlineTree(tasks).topLevel)).toEqual(["Parent"]);
  });
});

describe("outlineTree subtasksOf", () => {
  it("lists a task's direct subtasks in the same order, with completed ones last", () => {
    const { idOf, task } = newOutline();
    const tasks = [
      task("Parent"),
      task("Done", { status: "completed", parent: "Parent", priority: "p1" }),
      task("Blocked", { parent: "Parent", blockedBy: ["Ready"] }),
      task("Ready", { parent: "Parent" }),
      task("Grandchild", { parent: "Ready" }),
      task("Started", { status: "in progress", parent: "Parent" }),
    ];
    expect(titles(outlineTree(tasks).subtasksOf(idOf("Parent")))).toEqual([
      "Started",
      "Ready",
      "Blocked",
      "Done",
    ]);
  });
});

describe("byWhatCanMoveNow", () => {
  it("sorts any tasks of an outline, putting completed ones last", () => {
    const { task } = newOutline();
    const tasks = [
      task("Done", { status: "completed", priority: "p1" }),
      task("Waiting", { waiting: true }),
      task("Ready", { priority: "untriaged" }),
    ];
    expect(titles(Arr.sort(tasks, byWhatCanMoveNow(tasks)))).toEqual(["Ready", "Waiting", "Done"]);
  });
});
