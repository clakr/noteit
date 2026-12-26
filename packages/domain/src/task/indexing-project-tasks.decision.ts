import * as Domain from "@alchemy.run/domain";
import type { Read } from "@alchemy.run/domain/Decision";
import * as Effect from "effect/Effect";
import { activeProject, Project } from "../project/project.aggregate.ts";
import { projectKey } from "../project/project.id.ts";
import { IndexProjectTasks } from "./index-project-tasks.command.ts";
import { TaskIndex, TaskIndexed } from "./task-index.aggregate.ts";

export class IndexingProjectTasks extends Domain.Decision(IndexProjectTasks, {
  reads: { project: Project, index: TaskIndex },
  keyOf: (cmd) => ({ project: projectKey(cmd.spaceId, cmd.projectId), index: cmd.spaceId }),
  decide: Effect.fn(function* (
    { project, index }: { project: Read<typeof Project>; index: Read<typeof TaskIndex> },
    cmd: IndexProjectTasks,
  ) {
    const active = yield* activeProject(project.state, cmd);
    return active.tasks
      .filter((task) => !Object.hasOwn(index.state.projectOf, task.taskId))
      .map((task) =>
        index.record(new TaskIndexed({ taskId: task.taskId, projectId: cmd.projectId })),
      );
  }),
}) {}
