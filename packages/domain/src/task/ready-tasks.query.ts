import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { openBlockers, Project } from "../project/project.aggregate.ts";
import { InProject, projectKey } from "../project/project.id.ts";
import { checkProjectAccess } from "../project/project-access.ts";
import { SectionId } from "../project/section.id.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { PriorityLevel } from "./priority-level.ts";
import { TaskId } from "./task.id.ts";

export const ReadyTask = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  priority: PriorityLevel,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
});

export const ReadyTasksResult = Schema.Struct({ tasks: Schema.Array(ReadyTask) });
export type ReadyTasksResult = typeof ReadyTasksResult.Type;

export class ReadyTasks extends Domain.Query(
  "ReadyTasks",
  {
    input: InProject,
    success: ReadyTasksResult,
    middleware: [Session],
    rejects: [NoAccess, NoSuchProject],
  },
  {
    description: toolDescription(
      "A project's ready tasks: the work that can move now. A task is ready when its status is open (not in progress or completed), " +
        "no task blocking it is still open, and it isn't waiting on anything. In the order they were created.",
      { spaceId: "<your userId>", projectId: "<project id>" },
    ),
  },
) {}

export const ReadyTasksLive = ReadyTasks.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    return Effect.fn(function* ({ spaceId, projectId }) {
      yield* checkProjectAccess(spaceId);
      const project = yield* projects.get(projectKey(spaceId, projectId));
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      const tasks = project.tasks.flatMap((task) =>
        task.status === "open" &&
        task.waitingOn.length === 0 &&
        openBlockers(project, task).length === 0
          ? [
              {
                taskId: task.taskId,
                title: task.title,
                priority: task.level,
                sectionId: task.sectionId,
                parentId: task.parentId,
              },
            ]
          : [],
      );
      return { tasks };
    });
  }),
);
