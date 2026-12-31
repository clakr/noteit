import type { PriorityLevel } from "@noteit/domain/task/priority-level";
import type { TaskStatus } from "@noteit/domain/task/task-status";
import { SectionId } from "@noteit/domain/project/section.id";
import { TaskId } from "@noteit/domain/task/task.id";
import * as Arr from "effect/Array";
import { describe, expect, it } from "vitest";
import {
  blockedOrWaiting,
  byWhatCanMoveNow,
  inOutlineOrder,
  type OutlineTask,
  outlineTree,
} from "../src/task-order.ts";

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
      section?: SectionId;
    } = {},
  ): OutlineTask => ({
    id: idOf(title),
    title,
    status: details.status ?? "open",
    priority: details.priority ?? "p2",
    sectionId: details.section ?? null,
    parentId: details.parent === undefined ? null : idOf(details.parent),
    labels: [],
    requestedBy: [],
    toAsk: [],
    waitingOn:
      details.waiting === true ? [{ on: { _tag: "Text", text: "A reply" }, followUpOn: null }] : [],
    blockedBy: (details.blockedBy ?? []).map(idOf),
    followUpOf: [],
    relatesTo: [],
    revisitOn: null,
    resolution: details.status === "completed" ? "done" : null,
    createdAt: null,
  });
  return { idOf, task };
};

const titles = (tasks: ReadonlyArray<OutlineTask>) => tasks.map((each) => each.title);

describe("outlineTree openTopLevel", () => {
  it("puts in progress first, then ready, then waiting on, then blocked", () => {
    const { task } = newOutline();
    const tasks = [
      task("Blocked", { blockedBy: ["Blocker"] }),
      task("Waiting", { waiting: true }),
      task("Ready"),
      task("Started", { status: "in progress" }),
      task("Blocker", { status: "in progress", parent: "Started" }),
    ];
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual([
      "Started",
      "Ready",
      "Waiting",
      "Blocked",
    ]);
  });

  it("counts a task that is both blocked and waiting as blocked, and an in-progress one as in progress", () => {
    const { task } = newOutline();
    const tasks = [
      task("Blocked and waiting", { blockedBy: ["Blocker"], waiting: true }),
      task("Waiting", { waiting: true }),
      task("Forced start", { status: "in progress", blockedBy: ["Blocker"] }),
      task("Blocker", { parent: "Waiting" }),
    ];
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual([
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
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual(["Was blocked", "Waiting"]);
  });

  it("orders a group by priority, with untriaged after every level", () => {
    const { task } = newOutline();
    const tasks = [
      task("Untriaged", { priority: "untriaged" }),
      task("Low", { priority: "p3" }),
      task("High", { priority: "p1" }),
      task("Middle", { priority: "p2" }),
    ];
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual(["High", "Middle", "Low", "Untriaged"]);
  });

  it("keeps creation order between tasks of the same group and priority", () => {
    const { task } = newOutline();
    const tasks = [task("First"), task("Second"), task("Third")];
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual(["First", "Second", "Third"]);
  });

  it("groups a parent by its own blockers and waits, not its subtasks'", () => {
    const { task } = newOutline();
    const tasks = [
      task("Waiting", { waiting: true }),
      task("Parent of a blocked subtask"),
      task("Parent of a waiting subtask"),
      task("Blocked subtask", { parent: "Parent of a blocked subtask", blockedBy: ["Blocker"] }),
      task("Waiting subtask", { parent: "Parent of a waiting subtask", waiting: true }),
      task("Blocker", { parent: "Waiting" }),
    ];
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual([
      "Parent of a blocked subtask",
      "Parent of a waiting subtask",
      "Waiting",
    ]);
  });

  it("leaves out completed tasks and subtasks", () => {
    const { task } = newOutline();
    const tasks = [
      task("Done", { status: "completed" }),
      task("Parent"),
      task("Child", { parent: "Parent" }),
    ];
    expect(titles(outlineTree(tasks).openTopLevel)).toEqual(["Parent"]);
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

describe("outlineTree topLevelIn", () => {
  const design = SectionId.make("298e6cea-5b9d-45f0-817a-a04b2664c7ad");
  const launch = SectionId.make("417b9bff-658d-4dec-b281-d9154b0d3ade");

  it("sorts one section's top-level tasks, completed ones last", () => {
    const { task } = newOutline();
    const tasks = [
      task("Done", { section: design, status: "completed", priority: "p1" }),
      task("Blocked", { section: design, blockedBy: ["Elsewhere"] }),
      task("Ready", { section: design, priority: "untriaged" }),
      task("Started", { section: design, status: "in progress" }),
      task("Elsewhere", { section: launch }),
      task("No section"),
      task("Subtask", { section: design, parent: "Ready" }),
    ];
    const tree = outlineTree(tasks);
    expect(titles(tree.topLevelIn(design))).toEqual(["Started", "Ready", "Blocked", "Done"]);
    expect(titles(tree.topLevelIn(launch))).toEqual(["Elsewhere"]);
    expect(titles(tree.topLevelIn(null))).toEqual(["No section"]);
  });
});

describe("blockedOrWaiting", () => {
  it("says blocked for an open blocker, even while in progress and waiting too", () => {
    const { task } = newOutline();
    const tasks = [
      task("Blocked", { blockedBy: ["Blocker"] }),
      task("Both", { blockedBy: ["Blocker"], waiting: true }),
      task("Forced start", { status: "in progress", blockedBy: ["Blocker"] }),
      task("Blocker"),
    ];
    const markerOf = blockedOrWaiting(tasks);
    expect(tasks.map(markerOf)).toEqual(["blocked", "blocked", "blocked", undefined]);
  });

  it("says waiting on for a task with a wait and no open blocker", () => {
    const { task } = newOutline();
    const tasks = [
      task("Waiting", { waiting: true }),
      task("Was blocked", { blockedBy: ["Done blocker"], waiting: true }),
      task("Done blocker", { status: "completed" }),
    ];
    const markerOf = blockedOrWaiting(tasks);
    expect(tasks.map(markerOf)).toEqual(["waiting on", "waiting on", undefined]);
  });

  it("says nothing for a completed task", () => {
    const { task } = newOutline();
    const tasks = [
      task("Done", { status: "completed", blockedBy: ["Blocker"], waiting: true }),
      task("Blocker"),
    ];
    expect(tasks.map(blockedOrWaiting(tasks))).toEqual([undefined, undefined]);
  });
});

describe("inOutlineOrder", () => {
  it("puts tasks from another read in the outline's order, unknown ones last as they came", () => {
    const { idOf, task } = newOutline();
    const tasks = [
      task("Parent"),
      task("Blocked", { parent: "Parent", blockedBy: ["Ready"] }),
      task("Ready", { parent: "Parent" }),
      task("Started", { status: "in progress", parent: "Parent" }),
    ];
    const summaries = ["Unknown", "Blocked", "Ready", "Also unknown", "Started"].map((title) => ({
      taskId: idOf(title),
      title,
    }));
    const order = outlineTree(tasks).subtasksOf(idOf("Parent"));
    expect(inOutlineOrder(summaries, order).map((summary) => summary.title)).toEqual([
      "Started",
      "Ready",
      "Blocked",
      "Unknown",
      "Also unknown",
    ]);
  });
});
