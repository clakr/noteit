import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { CurrentActor } from "../current-actor.context.ts";
import type { InProject } from "../project/project.id.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { indexedProject, TaskIndex } from "./task-index.aggregate.ts";
import type { TaskId } from "./task.id.ts";

export const taskLocator = Effect.gen(function* () {
  const indexes = yield* TaskIndex;
  const locateTask = Effect.fnUntraced(function* (taskId: TaskId) {
    const { userId } = yield* CurrentActor;
    const index = yield* indexes.get(userId);
    return Option.map(indexedProject(index, taskId), (projectId): InProject => ({
      spaceId: userId,
      projectId,
    }));
  });
  const locatedTask = Effect.fnUntraced(function* (taskId: TaskId) {
    const location = yield* locateTask(taskId);
    if (Option.isNone(location)) return yield* new NoSuchTask({ taskId });
    return location.value;
  });
  return { locateTask, locatedTask };
});
