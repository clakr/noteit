import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export const ViaSubtask = {
  viaSubtaskId: Schema.optionalKey(TaskId),
};
