import type { Outline } from "@noteit/domain/project/project-outline.query";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import type { OutlineTask } from "./task-order.ts";

export type OutlineLabel = (typeof Outline.Type)["labels"][number];

export const labelsOfTask = (labels: ReadonlyArray<OutlineLabel>) => {
  const labelNamed = new Map(labels.map((label) => [label.name, label]));
  return (task: OutlineTask): ReadonlyArray<OutlineLabel> =>
    Arr.getSomes(task.labels.map((name) => Option.fromUndefinedOr(labelNamed.get(name))));
};
