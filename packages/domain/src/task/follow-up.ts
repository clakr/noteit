import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

/** Why a task is a follow-up of another. */
export const FollowUpKind = Schema.Literals(["split", "side effect", "replaces"]).annotate({
  description:
    'Why the task is a follow-up: "split" (split out of it), "side effect" (raised by doing it) or "replaces" (takes its place).',
});
export type FollowUpKind = typeof FollowUpKind.Type;

/** One followUpOf relation on a task: the task it follows up, and why. */
export const FollowUp = Schema.Struct({ taskId: TaskId, kind: FollowUpKind });
export type FollowUp = typeof FollowUp.Type;
