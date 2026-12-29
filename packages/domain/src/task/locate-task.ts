import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Order from "effect/Order";
import { CurrentActor } from "../current-actor.context.ts";
import { findTask, Project, taskIn } from "../project/project.aggregate.ts";
import { projectKey } from "../project/project.id.ts";
import { ManyTasksMatch } from "./many-tasks-match.rejection.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { type IndexedTask, indexedTasksMatching, TaskIndex } from "./task-index.aggregate.ts";
import type { TaskIdOrShort } from "./task.id.ts";

const byTaskId = Order.mapInput(Order.String, (match: IndexedTask) => match.taskId);

export const taskLocator = Effect.gen(function* () {
  const indexes = yield* TaskIndex;
  const projects = yield* Project;
  return Effect.fnUntraced(function* (sent: TaskIdOrShort) {
    const { userId } = yield* CurrentActor;
    const matches = indexedTasksMatching(yield* indexes.get(userId), sent);
    if (!Arr.isReadonlyArrayNonEmpty(matches)) return yield* new NoSuchTask({ taskId: sent });
    if (matches.length === 1) return { spaceId: userId, ...Arr.headNonEmpty(matches) };
    const tasks = yield* Effect.forEach(
      Arr.sort(matches, byTaskId),
      Effect.fnUntraced(function* ({ taskId, projectId }) {
        const project = yield* projects.get(projectKey(userId, projectId));
        const task = project._tag === "Active" ? findTask(project, taskId) : undefined;
        return task === undefined ? [] : [{ taskId, title: task.title }];
      }),
    );
    return yield* new ManyTasksMatch({ taskId: sent, tasks: tasks.flat() });
  });
});

export const taskReader = Effect.gen(function* () {
  const projects = yield* Project;
  const findTaskLocation = yield* taskLocator;
  return Effect.fnUntraced(function* (sent: TaskIdOrShort) {
    const location = yield* findTaskLocation(sent);
    const project = yield* projects.get(projectKey(location.spaceId, location.projectId));
    if (project._tag !== "Active") return yield* new NoSuchTask({ taskId: sent });
    const task = yield* taskIn(project, location.taskId);
    return { ...location, project, task };
  });
});
