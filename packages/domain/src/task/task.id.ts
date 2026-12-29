import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

const isFullOrShort = Schema.is(
  Schema.Union([Uuid, Schema.String.check(Schema.isPattern(/^[0-9a-fA-F]{8}$/))]),
);

export const TaskIdOrShort = Schema.String.check(
  Schema.makeFilter(isFullOrShort, {
    message: "Send a full task id or its first 8 characters",
    description: "A full task id (a UUID) or its first 8 characters, in upper or lower case.",
    toJsonSchema: () => [
      {
        pattern: "^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})?$",
      },
      true,
    ],
  }),
).pipe(Schema.brand("TaskIdOrShort"));
export type TaskIdOrShort = typeof TaskIdOrShort.Type;

export const TaskId = Uuid.pipe(Schema.brand("TaskIdOrShort"), Schema.brand("TaskId"));
export type TaskId = typeof TaskId.Type;

export const shortTaskIdOf = (taskId: TaskId): string => taskId.slice(0, 8);
