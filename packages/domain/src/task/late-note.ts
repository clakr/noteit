import * as Schema from "effect/Schema";
import type { TaskStatus } from "./task-status.ts";

/**
 * The field that flags a late note: a note, an FYI resolution or an incoming
 * relation that reached a task after it was completed. Left out otherwise.
 */
export const LateNote = {
  late: Schema.optionalKey(
    Schema.Literal(true).annotate({
      description: "Set when this landed on a completed task: a late note.",
    }),
  ),
};

/** The late-note flag for a write that lands on `task`. */
export const lateOn = (task: { readonly status: TaskStatus }): { readonly late?: true } =>
  task.status === "completed" ? { late: true } : {};
