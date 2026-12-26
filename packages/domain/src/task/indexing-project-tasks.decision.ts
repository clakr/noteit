import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { activeProject } from "../project/project.aggregate.ts";
import { IndexProjectTasks } from "./index-project-tasks.command.ts";
import { type ProjectAndIndex, projectAndIndex, projectAndIndexOf } from "./project-and-index.ts";
import { isIndexed, TaskIndexed } from "./task-index.aggregate.ts";

export class IndexingProjectTasks extends Domain.Decision(IndexProjectTasks, {
  reads: projectAndIndex,
  keyOf: projectAndIndexOf,
  decide: Effect.fn(function* ({ project, index }: ProjectAndIndex, cmd: IndexProjectTasks) {
    const active = yield* activeProject(project.state, cmd);
    return active.tasks
      .filter((task) => !isIndexed(index.state, task.taskId))
      .map((task) =>
        index.record(new TaskIndexed({ taskId: task.taskId, projectId: cmd.projectId })),
      );
  }),
}) {}
