import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { CurrentActor } from "../current-actor.context.ts";
import { Project, taskIn } from "../project/project.aggregate.ts";
import { type InProject, projectKey } from "../project/project.id.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { indexedProject, TaskIndex } from "./task-index.aggregate.ts";
import type { TaskId } from "./task.id.ts";

export const taskLocator = Effect.gen(function* () {
  const indexes = yield* TaskIndex;
  return Effect.fnUntraced(function* (taskId: TaskId) {
    const { userId } = yield* CurrentActor;
    const index = yield* indexes.get(userId);
    const projectId = indexedProject(index, taskId);
    if (Option.isNone(projectId)) return yield* new NoSuchTask({ taskId });
    const location: InProject = { spaceId: userId, projectId: projectId.value };
    return location;
  });
});

export const taskReader = Effect.gen(function* () {
  const projects = yield* Project;
  const findTaskLocation = yield* taskLocator;
  return Effect.fnUntraced(function* (taskId: TaskId) {
    const location = yield* findTaskLocation(taskId);
    const project = yield* projects.get(projectKey(location.spaceId, location.projectId));
    if (project._tag !== "Active") return yield* new NoSuchTask({ taskId });
    const task = yield* taskIn(project, taskId);
    return { ...location, project, task };
  });
});
