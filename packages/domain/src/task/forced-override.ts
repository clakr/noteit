import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export const ForceInput = {
  force: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Optional. true to go ahead even though a blocker, or for a completion a subtask, is still open. Needs a reason, and the override is logged.",
    }),
  ),
};

export const OverrodeBlockers = {
  overrodeBlockers: Schema.optionalKey(Schema.Array(TaskId)),
};

export const OverrodeOpenSubtasks = {
  overrodeOpenSubtasks: Schema.optionalKey(Schema.Array(TaskId)),
};
