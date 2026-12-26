import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { openBlockers, Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { SectionId } from "../project/section.id.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";
import { currentSpace } from "../current-actor.context.ts";

export const OpenBlocker = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
});

export const BlockedTask = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
  openBlockers: Schema.Array(OpenBlocker),
});

export const BlockedTasksResult = Schema.Struct({ tasks: Schema.Array(BlockedTask) });
export type BlockedTasksResult = typeof BlockedTasksResult.Type;

export class BlockedTasks extends Domain.Query(
  "BlockedTasks",
  {
    input: { projectId: ProjectId },
    success: BlockedTasksResult,
    middleware: [Session],
    rejects: [NoSuchProject],
  },
  {
    description: toolDescription(
      "A project's blocked tasks that aren't completed, each with the open blockers holding it up, so you can see what is stuck and on what. " +
        "A blocker stops counting once it is completed. In the order they were created.",
      { projectId: "<project id>" },
    ),
  },
) {}

export const BlockedTasksLive = BlockedTasks.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    return Effect.fn(function* ({ projectId }) {
      const spaceId = yield* currentSpace;
      const project = yield* projects.get(projectKey(spaceId, projectId));
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      const tasks = project.tasks.flatMap((task) => {
        if (task.status === "completed") return [];
        const blockers = openBlockers(project, task).map((blocker) => ({
          taskId: blocker.taskId,
          title: blocker.title,
          status: blocker.status,
        }));
        return blockers.length === 0
          ? []
          : [
              {
                taskId: task.taskId,
                title: task.title,
                status: task.status,
                sectionId: task.sectionId,
                parentId: task.parentId,
                openBlockers: blockers,
              },
            ];
      });
      return { tasks };
    });
  }),
);
