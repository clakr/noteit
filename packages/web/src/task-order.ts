import type { Outline } from "@noteit/domain/project/project-outline.query";
import { DefaultScale, type PriorityLevel } from "@noteit/domain/task/priority-level";
import type { TaskId } from "@noteit/domain/task/task.id";
import * as Arr from "effect/Array";
import * as Order from "effect/Order";

export type OutlineTask = (typeof Outline.Type)["tasks"][number];

type Group = "in progress" | "ready" | "waiting on" | "blocked" | "completed";
const groups: ReadonlyArray<Group> = ["in progress", "ready", "waiting on", "blocked", "completed"];

const priorityRank = (priority: PriorityLevel): number => {
  const rank = DefaultScale.findIndex((level) => level === priority);
  return rank === -1 ? DefaultScale.length : rank;
};

const byWhatCanMoveNow = (everyTask: ReadonlyArray<OutlineTask>): Order.Order<OutlineTask> => {
  const statusOf = new Map(everyTask.map((task) => [task.id, task.status]));
  const createdAt = new Map(everyTask.map((task, index) => [task.id, index]));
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
    Order.mapInput(Order.Number, (task: OutlineTask) => createdAt.get(task.id) ?? 0),
  ]);
};

export const topLevelTasks = (everyTask: ReadonlyArray<OutlineTask>): ReadonlyArray<OutlineTask> =>
  Arr.sort(
    everyTask.filter((task) => task.parentId === null && task.status !== "completed"),
    byWhatCanMoveNow(everyTask),
  );

export const subtasksOf = (
  everyTask: ReadonlyArray<OutlineTask>,
  parentId: TaskId,
): ReadonlyArray<OutlineTask> =>
  Arr.sort(
    everyTask.filter((task) => task.parentId === parentId),
    byWhatCanMoveNow(everyTask),
  );
