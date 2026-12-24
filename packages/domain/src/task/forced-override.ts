import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export const ForceInput = {
  force: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Optional. true to go past an open blocker, or open subtasks on completion. Needs a reason.",
    }),
  ),
};

export const OverrodeBlockers = {
  overrodeBlockers: Schema.optionalKey(Schema.Array(TaskId)),
};

export const OverrodeOpenSubtasks = {
  overrodeOpenSubtasks: Schema.optionalKey(Schema.Array(TaskId)),
};
