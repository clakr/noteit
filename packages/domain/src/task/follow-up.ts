import * as Schema from "effect/Schema";
import { TaskId } from "./task.id.ts";

export const FollowUpKind = Schema.Literals(["split", "side effect", "replaces"]).annotate({
  description:
    'Why it follows up: "split" (split out), "side effect" (raised by doing it) or "replaces".',
});
export type FollowUpKind = typeof FollowUpKind.Type;

export const FollowUp = Schema.Struct({ taskId: TaskId, kind: FollowUpKind });
export type FollowUp = typeof FollowUp.Type;
