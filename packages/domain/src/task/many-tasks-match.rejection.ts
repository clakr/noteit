import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { TaskId, TaskIdOrShort } from "./task.id.ts";

export class ManyTasksMatch extends Domain.Rejection(
  "ManyTasksMatch",
  {
    taskId: TaskIdOrShort,
    tasks: Schema.Array(Schema.Struct({ taskId: TaskId, title: Schema.NonEmptyString })),
  },
  {
    description:
      "Several of your tasks match this taskId; tasks lists each with its full taskId and title. Send the full taskId of the one you mean.",
  },
) {}
