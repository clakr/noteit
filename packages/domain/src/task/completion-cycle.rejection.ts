import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export const CompletionStep = Schema.Struct({
  taskId: TaskId,
  needs: Schema.Literals(["blocker", "subtask"]),
});
export type CompletionStep = typeof CompletionStep.Type;

export class CompletionCycle extends Domain.Rejection(
  "CompletionCycle",
  { taskId: TaskId, cycle: Schema.Array(CompletionStep) },
  {
    description:
      "This would make a loop of blockers and subtasks in which no task could be completed without force. " +
      "cycle lists the tasks from taskId on: each can't be completed before the next one, and the last can't before the first. " +
      "needs says what the next task is to this one: its blocker or its subtask. " +
      "Leave this write out, remove one of the blocks in the loop with RemoveBlocker, or move one of its tasks to another parent with MoveTask.",
  },
) {}
