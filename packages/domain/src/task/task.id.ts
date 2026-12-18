import * as Schema from "effect/Schema";

/** The id a client chooses for a task, unique within its project. */
export const TaskId = Schema.NonEmptyString.pipe(Schema.brand("TaskId"));
export type TaskId = typeof TaskId.Type;
