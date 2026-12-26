import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { SectionId } from "../project/section.id.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { Untriaged } from "./priority-level.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";
import { currentSpace } from "../current-actor.context.ts";

export const UntriagedTask = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
});

export class UntriagedTasks extends Domain.Query(
  "UntriagedTasks",
  {
    input: { projectId: ProjectId },
    success: Schema.Struct({ tasks: Schema.Array(UntriagedTask) }),
    middleware: [Session],
    rejects: [NoSuchProject],
  },
  {
    description: toolDescription(
      "List a project's untriaged tasks that aren't completed, so their priority can be decided with SetTaskPriority.",
      { projectId: "<project id>" },
    ),
  },
) {}

export const UntriagedTasksLive = UntriagedTasks.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    return Effect.fn(function* ({ projectId }) {
      const spaceId = yield* currentSpace;
      const project = yield* projects.get(projectKey(spaceId, projectId));
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      const tasks = project.tasks.flatMap((task) =>
        task.level === Untriaged && task.status !== "completed"
          ? [
              {
                taskId: task.taskId,
                title: task.title,
                status: task.status,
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
