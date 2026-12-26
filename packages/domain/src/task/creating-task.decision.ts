import * as Domain from "@alchemy.run/domain";
import type { Read } from "@alchemy.run/domain/Decision";
import * as Effect from "effect/Effect";
import { createTask, Project } from "../project/project.aggregate.ts";
import { projectKey } from "../project/project.id.ts";
import { CreateTask, TaskAlreadyExists } from "./create-task.command.ts";
import { TaskIndex, TaskIndexed } from "./task-index.aggregate.ts";

export class CreatingTask extends Domain.Decision(CreateTask, {
  reads: { project: Project, index: TaskIndex },
  keyOf: (cmd) => ({ project: projectKey(cmd.spaceId, cmd.projectId), index: cmd.spaceId }),
  decide: Effect.fn(function* (
    { project, index }: { project: Read<typeof Project>; index: Read<typeof TaskIndex> },
    cmd: CreateTask,
  ) {
    const events = yield* createTask(project.state, cmd);
    if (Object.hasOwn(index.state.projectOf, cmd.taskId))
      return yield* new TaskAlreadyExists({ taskId: cmd.taskId });
    return [
      ...events.map((event) => project.record(event)),
      index.record(new TaskIndexed({ taskId: cmd.taskId, projectId: cmd.projectId })),
    ];
  }),
}) {}
