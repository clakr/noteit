import type { Outline } from "@noteit/domain/project/project-outline.query";
import { DefaultScale, isScaleLevel, type PriorityLevel } from "@noteit/domain/task/priority-level";
import type { SectionId } from "@noteit/domain/project/section.id";
import type { TaskId } from "@noteit/domain/task/task.id";
import * as Arr from "effect/Array";
import * as Order from "effect/Order";

export type OutlineTask = (typeof Outline.Type)["tasks"][number];

export type BlockedOrWaiting = "blocked" | "waiting on";

type Group = "in progress" | "ready" | BlockedOrWaiting | "completed";
const groups: ReadonlyArray<Group> = ["in progress", "ready", "waiting on", "blocked", "completed"];

const priorityRank = (priority: PriorityLevel): number =>
  isScaleLevel(priority) ? DefaultScale.indexOf(priority) : DefaultScale.length;

export const blockedOrWaiting = (everyTask: ReadonlyArray<OutlineTask>) => {
  const statusOf = new Map(everyTask.map((task) => [task.id, task.status]));
  const hasOpenBlocker = (task: OutlineTask) =>
    task.blockedBy.some((id) => {
      const status = statusOf.get(id);
      return status !== undefined && status !== "completed";
    });
  return (task: OutlineTask): BlockedOrWaiting | undefined =>
    task.status === "completed"
      ? undefined
      : hasOpenBlocker(task)
        ? "blocked"
        : task.waitingOn.length > 0
          ? "waiting on"
          : undefined;
};

export const byWhatCanMoveNow = (
  everyTask: ReadonlyArray<OutlineTask>,
): Order.Order<OutlineTask> => {
  const markerOf = blockedOrWaiting(everyTask);
  const outlinePosition = new Map(everyTask.map((task, index) => [task.id, index]));
  const groupOf = (task: OutlineTask): Group =>
    task.status === "completed"
      ? "completed"
      : task.status === "in progress"
        ? "in progress"
        : (markerOf(task) ?? "ready");
  return Order.combineAll([
    Order.mapInput(Order.Number, (task: OutlineTask) => groups.indexOf(groupOf(task))),
    Order.mapInput(Order.Number, (task: OutlineTask) => priorityRank(task.priority)),
    Order.mapInput(Order.Number, (task: OutlineTask) => outlinePosition.get(task.id) ?? 0),
  ]);
};

export interface OutlineTree {
  readonly openTopLevel: ReadonlyArray<OutlineTask>;
  readonly topLevelIn: (sectionId: SectionId | null) => ReadonlyArray<OutlineTask>;
  readonly subtasksOf: (taskId: TaskId) => ReadonlyArray<OutlineTask>;
}

const topLevelKey = Symbol("top level");

export const outlineTree = (everyTask: ReadonlyArray<OutlineTask>): OutlineTree => {
  const sorted = Arr.sort(everyTask, byWhatCanMoveNow(everyTask));
  const children = Arr.groupBy(sorted, (task) => task.parentId ?? topLevelKey);
  const topLevelTasks = children[topLevelKey] ?? [];
  return {
    openTopLevel: topLevelTasks.filter((task) => task.status !== "completed"),
    topLevelIn: (sectionId) => topLevelTasks.filter((task) => task.sectionId === sectionId),
    subtasksOf: (taskId) => children[taskId] ?? [],
  };
};

export const inOutlineOrder = <T extends { readonly taskId: TaskId }>(
  tasks: ReadonlyArray<T>,
  outlineOrder: ReadonlyArray<OutlineTask>,
): ReadonlyArray<T> => {
  const position = new Map(outlineOrder.map((task, index) => [task.id, index]));
  return Arr.sort(
    tasks,
    Order.mapInput(Order.Number, (task: T) => position.get(task.taskId) ?? outlineOrder.length),
  );
};
