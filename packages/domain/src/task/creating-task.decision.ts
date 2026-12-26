import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { createTask } from "../project/project.aggregate.ts";
import { CreateTask, TaskAlreadyExists } from "./create-task.command.ts";
import { type ProjectAndIndex, projectAndIndex, projectAndIndexOf } from "./project-and-index.ts";
import { isIndexed, TaskIndexed } from "./task-index.aggregate.ts";

export class CreatingTask extends Domain.Decision(CreateTask, {
  reads: projectAndIndex,
  keyOf: projectAndIndexOf,
  decide: Effect.fn(function* ({ project, index }: ProjectAndIndex, cmd: CreateTask) {
    const events = yield* createTask(project.state, cmd);
    if (isIndexed(index.state, cmd.taskId))
      return yield* new TaskAlreadyExists({ taskId: cmd.taskId });
    return [
      ...events.map((event) => project.record(event)),
      index.record(new TaskIndexed({ taskId: cmd.taskId, projectId: cmd.projectId })),
    ];
  }),
}) {}
