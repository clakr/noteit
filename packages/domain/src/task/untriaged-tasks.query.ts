import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { Project } from "../project/project.aggregate.ts";
import { InProject, projectKey } from "../project/project.id.ts";
import { checkProjectAccess } from "../project/project-access.ts";
import { SectionId } from "../project/section.id.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { Untriaged } from "./priority-level.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";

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
    input: InProject,
    success: Schema.Struct({ tasks: Schema.Array(UntriagedTask) }),
    middleware: [Session],
    rejects: [NoAccess, NoSuchProject],
  },
  {
    description: toolDescription(
      "List a project's untriaged tasks that aren't completed, so their priority can be decided with SetTaskPriority.",
      { spaceId: "<your userId>", projectId: "<project id>" },
    ),
  },
) {}

export const UntriagedTasksLive = UntriagedTasks.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    return Effect.fn(function* ({ spaceId, projectId }) {
      yield* checkProjectAccess(spaceId);
      const project = yield* projects.get(projectKey(spaceId, projectId));
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      const tasks = Object.entries(project.tasks).flatMap(([taskId, task]) =>
        task.level === Untriaged && task.status !== "completed"
          ? [
              {
                taskId: TaskId.make(taskId),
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
