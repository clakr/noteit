import * as Schema from "effect/Schema";
import { ProjectId } from "../project/project.id.ts";
import { TaskId } from "./task.id.ts";

/** A task in any project of the same space. */
export const TaskRef = Schema.Struct({ projectId: ProjectId, taskId: TaskId }).annotate({
  description: '{"projectId":"<project id>","taskId":"<task id>"}, in the same space.',
});
export type TaskRef = typeof TaskRef.Type;

export const sameTask = (a: TaskRef, b: TaskRef): boolean =>
  a.projectId === b.projectId && a.taskId === b.taskId;
