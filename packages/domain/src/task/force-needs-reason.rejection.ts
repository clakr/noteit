import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export class ForceNeedsReason extends Domain.Rejection(
  "ForceNeedsReason",
  {
    taskId: TaskId,
    openBlockers: Schema.Array(TaskId),
    openSubtasks: Schema.optionalKey(Schema.Array(TaskId)),
  },
  {
    description:
      "Forcing a task past its open blockers (openBlockers) or open subtasks (openSubtasks) needs a reason, which goes in the activity log. " +
      "Send the write again with a reason saying why it can't wait.",
  },
) {}
