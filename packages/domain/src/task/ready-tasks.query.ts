import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { LabelName } from "../label/label.ts";
import { UnknownLabel } from "../label/unknown-label.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import {
  labelCalled,
  labelNamesOf,
  openBlockers,
  openSubtasks,
} from "../project/project.aggregate.ts";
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
  labels: Schema.Array(LabelName),
  openSubtasks: Schema.Array(TaskId),
});

export const ReadyTasksResult = Schema.Struct({ tasks: Schema.Array(ReadyTask) });
export type ReadyTasksResult = typeof ReadyTasksResult.Type;

export class ReadyTasks extends Domain.Query(
  "ReadyTasks",
  {
    input: {
      projectId: ProjectId,
      label: Schema.optionalKey(Schema.NonEmptyString).annotateKey({
        description: "A label's name: only ready tasks with that label are listed.",
      }),
    },
    success: ReadyTasksResult,
    middleware: [Session],
    rejects: [NoSuchProject, UnknownLabel],
  },
  {
    description: toolDescription(
      "A project's ready tasks: the work that can move now. A task is ready when its status is open (not in progress or completed), " +
        "no task blocking it is still open, and it isn't waiting on anything. In the order they were created. " +
        "Send label, a label's name ignoring case, to list only the ready tasks that have it; a retired label works too. " +
        "Each task is { taskId, title, priority, sectionId, parentId, labels, openSubtasks }, with labels as names. " +
        "openSubtasks lists the ids of its subtasks, at any depth, that aren't completed: look at those first.",
      "relations",
      { projectId: "<project id>", label: "<label name, optional>" },
    ),
  },
) {}

export const ReadyTasksLive = ReadyTasks.toLayer(
  Effect.gen(function* () {
    const readProject = yield* projectReader;
    return Effect.fn(function* ({ projectId, label: name }) {
      const { project } = yield* readProject(projectId);
      const label = name === undefined ? undefined : yield* labelCalled(project, name);
      const tasks = project.tasks.flatMap((task) =>
        task.status === "open" &&
        task.waitingOn.length === 0 &&
        openBlockers(project, task).length === 0 &&
        (label === undefined || task.labels.includes(label.labelId))
          ? [
              {
                taskId: task.taskId,
                title: task.title,
                priority: task.level,
                sectionId: task.sectionId,
                parentId: task.parentId,
                labels: labelNamesOf(project, task),
                openSubtasks: openSubtasks(project, task.taskId),
              },
            ]
          : [],
      );
      return { tasks };
    });
  }),
);
