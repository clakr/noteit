import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export const ForceInput = {
  force: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Optional. true to start or complete the task even though a blocker is still open. Needs a reason, and the override is logged.",
    }),
  ),
};

export const OverrodeBlockers = {
  overrodeBlockers: Schema.optionalKey(Schema.Array(TaskId)),
};
