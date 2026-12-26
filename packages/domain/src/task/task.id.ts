import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const TaskId = Uuid.pipe(Schema.brand("TaskId"));
export type TaskId = typeof TaskId.Type;
