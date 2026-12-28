import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { openBlockers } from "../project/project.aggregate.ts";
import { ProjectId } from "../project/project.id.ts";
import { SectionId } from "../project/section.id.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { PriorityLevel } from "./priority-level.ts";
import { TaskId } from "./task.id.ts";
import { projectReader } from "../project/project-reader.ts";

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
    input: { projectId: ProjectId },
    success: ReadyTasksResult,
    middleware: [Session],
    rejects: [NoSuchProject],
  },
  {
    description: toolDescription(
      "A project's ready tasks: the work that can move now. A task is ready when its status is open (not in progress or completed), " +
        "no task blocking it is still open, and it isn't waiting on anything. In the order they were created.",
      "relations",
      { projectId: "<project id>" },
    ),
  },
) {}

export const ReadyTasksLive = ReadyTasks.toLayer(
  Effect.gen(function* () {
    const readProject = yield* projectReader;
    return Effect.fn(function* ({ projectId }) {
      const { project } = yield* readProject(projectId);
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
