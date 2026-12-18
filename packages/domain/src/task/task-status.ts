import * as Schema from "effect/Schema";

export const TaskStatus = Schema.Literals(["open", "in progress", "completed"]);
export type TaskStatus = typeof TaskStatus.Type;
