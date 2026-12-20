import * as Schema from "effect/Schema";
import type { TaskStatus } from "./task-status.ts";

export const LateNote = {
  late: Schema.optionalKey(
    Schema.Literal(true).annotate({
      description: "Set when this landed on a completed task: a late note.",
    }),
  ),
};

export const lateOn = (task: { readonly status: TaskStatus }): { readonly late?: true } =>
  task.status === "completed" ? { late: true } : {};
