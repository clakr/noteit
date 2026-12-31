import * as Domain from "@alchemy.run/domain";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import { DayActivity, NoDayWrites } from "../day/day-activity.view.ts";
import { LabelId } from "../label/label.id.ts";
import { Label, LabelName } from "../label/label.ts";
import { PersonId } from "../people/person.id.ts";
import { Session } from "../session.middleware.ts";
import { PriorityLevel } from "../task/priority-level.ts";
import { TaskStatus } from "../task/task-status.ts";
import { TaskId } from "../task/task.id.ts";
import { FollowUp } from "../task/follow-up.ts";
import { FollowUpDate } from "../task/follow-up-date.ts";
import { Resolution } from "../task/resolution.ts";
import { TaskRef } from "../task/task-ref.ts";
import { Wait } from "../task/wait.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { ProjectId, projectKey } from "./project.id.ts";
import { SectionId } from "./section.id.ts";
import { completionOf, labelNamesOf } from "./project.aggregate.ts";
import { projectReader } from "./project-reader.ts";

export const Outline = Schema.Struct({
  project: Schema.Struct({ id: ProjectId, name: Schema.NonEmptyString }),
  sections: Schema.Array(Schema.Struct({ id: SectionId, name: Schema.NonEmptyString })),
  labels: Schema.Array(Schema.Struct({ id: LabelId, ...Struct.omit(Label.fields, ["labelId"]) })),
  tasks: Schema.Array(
    Schema.Struct({
      id: TaskId,
      title: Schema.NonEmptyString,
      status: TaskStatus,
      priority: PriorityLevel,
      sectionId: Schema.NullOr(SectionId),
      parentId: Schema.NullOr(TaskId),
      labels: Schema.Array(LabelName),
      requestedBy: Schema.Array(PersonId),
      toAsk: Schema.Array(PersonId),
      waitingOn: Schema.Array(Wait),
      blockedBy: Schema.Array(TaskId),
      followUpOf: Schema.Array(FollowUp),
      relatesTo: Schema.Array(TaskRef),
      revisitOn: Schema.NullOr(FollowUpDate),
      resolution: Schema.NullOr(Resolution),
      createdAt: Schema.NullOr(Schema.DateTimeUtc),
    }),
  ),
  completedLeftOut: Schema.Int,
});

export class ProjectOutline extends Domain.Query(
  "ProjectOutline",
  {
    input: {
      projectId: ProjectId,
      leaveOutCompleted: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            "true to leave completed tasks out of tasks. completedLeftOut then counts them.",
        }),
      ),
    },
    success: Outline,
    waitsFor: [DayActivity],
    middleware: [Session],
    rejects: [NoSuchProject],
  },
  {
    description: toolDescription(
      "A project's structure: its name, its sections in order, its labels, retired ones too, and its tasks in the order they were created, completed ones too unless you send leaveOutCompleted: true. " +
        "Send it unless you need completed tasks. completedLeftOut says how many were left out, 0 when none were. " +
        "When some were, a task id from the same project that isn't in tasks, such as in blockedBy or parentId, is a completed task. " +
        "Tasks are flat: a subtask names its parent in parentId. Each task lists the names of its labels, its requestedBy people, the people it has a question still toAsk, what it is waitingOn, the tasks it is blockedBy (completed ones too), " +
        "the tasks it is a followUpOf, the tasks it relatesTo (with their projectId), revisitOn, the day to check a completed task again, and resolution, how a completed task ended (both null unless completed). " +
        "createdAt is when the task was created, an ISO-8601 UTC date-time, or null for a moment after a write. " +
        "Use it to find the ids of sections, labels and tasks. " +
        "It answers { project, sections, labels, tasks, completedLeftOut }: project is { id, name }; sections are { id, name }; labels are { id, name, description, colour, group, retired }; each task is " +
        "{ id, title, status, priority, sectionId, parentId, labels, requestedBy, toAsk, waitingOn, blockedBy, followUpOf, relatesTo, revisitOn, resolution, createdAt }. " +
        "requestedBy and toAsk list person ids; waitingOn lists { on, followUpOn }; followUpOf lists { taskId, kind }; relatesTo lists { projectId, taskId }. " +
        "Descriptions aren't included.",
      "projects",
      { projectId: "<project id>", leaveOutCompleted: true },
    ),
  },
) {}

export const ProjectOutlineLive = ProjectOutline.toLayer(
  Effect.gen(function* () {
    const readProject = yield* projectReader;
    const histories = yield* DayActivity;
    return Effect.fn(function* ({ projectId, leaveOutCompleted = false }) {
      const { spaceId, project } = yield* readProject(projectId);
      const history = yield* histories.get(projectKey(spaceId, projectId)).pipe(Effect.orDie);
      const { tasksCreated } = Option.getOrElse(history, () => NoDayWrites);
      const createdAt = new Map(tasksCreated.map(({ taskId, at }) => [taskId, at]));
      const tasks = leaveOutCompleted
        ? Arr.filter(project.tasks, (task) => task.status !== "completed")
        : project.tasks;
      return {
        project: { id: projectId, name: project.name },
        sections: project.sections.map((section) => ({
          id: section.sectionId,
          name: section.name,
        })),
        labels: project.labels.map(({ labelId, ...label }) => ({ id: labelId, ...label })),
        tasks: tasks.map((task) => {
          const completion = completionOf(task);
          return {
            id: task.taskId,
            title: task.title,
            status: task.status,
            priority: task.level,
            sectionId: task.sectionId,
            parentId: task.parentId,
            labels: labelNamesOf(project, task),
            requestedBy: task.requestedBy,
            toAsk: task.toAsk,
            waitingOn: task.waitingOn,
            blockedBy: task.blockedBy,
            followUpOf: task.followUpOf,
            relatesTo: task.relatesTo,
            revisitOn: completion?.revisitOn ?? null,
            resolution: completion?.resolution ?? null,
            createdAt: createdAt.get(task.taskId) ?? null,
          };
        }),
        completedLeftOut: project.tasks.length - tasks.length,
      };
    });
  }),
);
