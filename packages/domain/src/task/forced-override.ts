import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

/** The input field that lets a start or a completion past open blockers. */
export const ForceInput = {
  force: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Optional. true to start or complete the task even though a blocker is still open. Needs a reason, and the override is logged.",
    }),
  ),
};

/** The event field that records a forced override: the open blockers the write went past. */
export const OverrodeBlockers = {
  overrodeBlockers: Schema.optionalKey(Schema.Array(TaskId)),
};
