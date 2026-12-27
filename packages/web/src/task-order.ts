import type { Outline } from "@noteit/domain/project/project-outline.query";
import { DefaultScale, isScaleLevel, type PriorityLevel } from "@noteit/domain/task/priority-level";
import type { TaskId } from "@noteit/domain/task/task.id";
import * as Arr from "effect/Array";
import * as Order from "effect/Order";

export type OutlineTask = (typeof Outline.Type)["tasks"][number];

type Group = "in progress" | "ready" | "waiting on" | "blocked" | "completed";
const groups: ReadonlyArray<Group> = ["in progress", "ready", "waiting on", "blocked", "completed"];

const priorityRank = (priority: PriorityLevel): number =>
  isScaleLevel(priority) ? DefaultScale.indexOf(priority) : DefaultScale.length;

export const byWhatCanMoveNow = (
  everyTask: ReadonlyArray<OutlineTask>,
): Order.Order<OutlineTask> => {
  const statusOf = new Map(everyTask.map((task) => [task.id, task.status]));
  const outlinePosition = new Map(everyTask.map((task, index) => [task.id, index]));
  const hasOpenBlocker = (task: OutlineTask) =>
    task.blockedBy.some((id) => {
      const status = statusOf.get(id);
      return status !== undefined && status !== "completed";
    });
  const groupOf = (task: OutlineTask): Group =>
    task.status === "completed"
      ? "completed"
      : task.status === "in progress"
        ? "in progress"
        : hasOpenBlocker(task)
          ? "blocked"
          : task.waitingOn.length > 0
            ? "waiting on"
            : "ready";
  return Order.combineAll([
    Order.mapInput(Order.Number, (task: OutlineTask) => groups.indexOf(groupOf(task))),
    Order.mapInput(Order.Number, (task: OutlineTask) => priorityRank(task.priority)),
    Order.mapInput(Order.Number, (task: OutlineTask) => outlinePosition.get(task.id) ?? 0),
  ]);
};

export interface OutlineTree {
  readonly topLevel: ReadonlyArray<OutlineTask>;
  readonly subtasksOf: (taskId: TaskId) => ReadonlyArray<OutlineTask>;
}

const topLevelKey = Symbol("top level");

export const outlineTree = (everyTask: ReadonlyArray<OutlineTask>): OutlineTree => {
  const sorted = Arr.sort(everyTask, byWhatCanMoveNow(everyTask));
  const children = Arr.groupBy(sorted, (task) => task.parentId ?? topLevelKey);
  return {
    topLevel: (children[topLevelKey] ?? []).filter((task) => task.status !== "completed"),
    subtasksOf: (taskId) => children[taskId] ?? [],
  };
};
