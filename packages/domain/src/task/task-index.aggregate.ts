import * as Domain from "@alchemy.run/domain";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";
import { ProjectId } from "../project/project.id.ts";
import { UserId } from "../user/user.id.ts";
import { shortTaskIdOf, TaskId, type TaskIdOrShort } from "./task.id.ts";

export class TaskIndexed extends Domain.Event("TaskIndexed", {
  taskId: TaskId,
  projectId: ProjectId,
}) {}

export class TaskIndex extends Domain.Aggregate("TaskIndex", {
  id: UserId,
  state: Schema.Struct({ projectOf: Schema.Record(TaskId, ProjectId) }),
  initial: { projectOf: {} },
  events: [TaskIndexed],
  evolve: {
    TaskIndexed: (index, e) => ({ projectOf: { ...index.projectOf, [e.taskId]: e.projectId } }),
  },
}) {}

type TaskIndexState = Domain.Aggregate.StateOf<typeof TaskIndex>;

export const indexedProject = (index: TaskIndexState, taskId: TaskId): Option.Option<ProjectId> =>
  Record.get(index.projectOf, taskId);

export interface IndexedTask {
  readonly taskId: TaskId;
  readonly projectId: ProjectId;
}

export const indexedTasksMatching = (
  index: TaskIndexState,
  sent: TaskIdOrShort,
): ReadonlyArray<IndexedTask> => {
  const indexed = Record.collect(index.projectOf, (taskId, projectId) => ({ taskId, projectId }));
  const lowercase = sent.toLowerCase();
  return Option.match(
    Arr.findFirst(indexed, ({ taskId }) => taskId === sent),
    {
      onSome: Arr.of,
      onNone: () =>
        Arr.filter(indexed, ({ taskId }) =>
          [taskId, shortTaskIdOf(taskId)].some((id) => id.toLowerCase() === lowercase),
        ),
    },
  );
};

export const isIndexed = (index: TaskIndexState, taskId: TaskId): boolean =>
  Option.isSome(indexedProject(index, taskId));
