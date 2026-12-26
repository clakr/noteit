import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Record from "effect/Record";
import { CurrentActor } from "../current-actor.context.ts";
import { TaskIndex } from "./task-index.aggregate.ts";
import type { TaskId } from "./task.id.ts";

export const locateTask = Effect.fnUntraced(function* (taskId: TaskId) {
  const { userId } = yield* CurrentActor;
  const index = yield* (yield* TaskIndex).get(userId);
  return Option.map(Record.get(index.projectOf, taskId), (projectId) => ({
    spaceId: userId,
    projectId,
  }));
});
