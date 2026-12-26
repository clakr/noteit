import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { CurrentActor } from "../current-actor.context.ts";
import type { InProject } from "../project/project.id.ts";
import { indexedProject, TaskIndex } from "./task-index.aggregate.ts";
import type { TaskId } from "./task.id.ts";

export const locateTask = Effect.fnUntraced(function* (taskId: TaskId) {
  const { userId } = yield* CurrentActor;
  const index = yield* (yield* TaskIndex).get(userId);
  return Option.map(indexedProject(index, taskId), (projectId): InProject => ({
    spaceId: userId,
    projectId,
  }));
});
