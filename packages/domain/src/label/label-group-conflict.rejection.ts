import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { TaskId } from "../task/task.id.ts";
import { LabelId } from "./label.id.ts";
import { LabelGroup } from "./label.ts";

export class LabelGroupConflict extends Domain.Rejection(
  "LabelGroupConflict",
  { labelId: LabelId, group: LabelGroup, taskIds: Schema.Array(TaskId) },
  {
    description:
      "The tasks in taskIds would have two labels from this group, and a task can have only one. Completed tasks count. " +
      "Remove one of the two from each with RemoveLabel first, or pick another group.",
  },
) {}
