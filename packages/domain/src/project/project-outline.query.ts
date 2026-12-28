import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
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
import { ProjectId } from "./project.id.ts";
import { SectionId } from "./section.id.ts";
import { completionOf } from "./project.aggregate.ts";
import { projectReader } from "./project-reader.ts";

export const Outline = Schema.Struct({
  project: Schema.Struct({ id: ProjectId, name: Schema.NonEmptyString }),
  sections: Schema.Array(Schema.Struct({ id: SectionId, name: Schema.NonEmptyString })),
  tasks: Schema.Array(
    Schema.Struct({
      id: TaskId,
      title: Schema.NonEmptyString,
      status: TaskStatus,
      priority: PriorityLevel,
      sectionId: Schema.NullOr(SectionId),
      parentId: Schema.NullOr(TaskId),
      requestedBy: Schema.Array(PersonId),
      toAsk: Schema.Array(PersonId),
      waitingOn: Schema.Array(Wait),
      blockedBy: Schema.Array(TaskId),
      followUpOf: Schema.Array(FollowUp),
      relatesTo: Schema.Array(TaskRef),
      revisitOn: Schema.NullOr(FollowUpDate),
      resolution: Schema.NullOr(Resolution),
    }),
  ),
});

export class ProjectOutline extends Domain.Query(
  "ProjectOutline",
  {
    input: { projectId: ProjectId },
    success: Outline,
    middleware: [Session],
    rejects: [NoSuchProject],
  },
  {
    description: toolDescription(
      "A project's structure: its name, its sections in order, and every task, completed ones too, in the order they were created. " +
        "Tasks are flat: a subtask names its parent in parentId. Each task lists its requestedBy people, the people it has a question still toAsk, what it is waitingOn, the tasks it is blockedBy (completed ones too), " +
        "the tasks it is a followUpOf, the tasks it relatesTo (with their projectId), revisitOn, the day to check a completed task again, and resolution, how a completed task ended (both null unless completed). " +
        "Use it to find the ids of sections and tasks. " +
        "It answers { project, sections, tasks }: project is { id, name }; sections are { id, name }; each task is " +
        "{ id, title, status, priority, sectionId, parentId, requestedBy, toAsk, waitingOn, blockedBy, followUpOf, relatesTo, revisitOn, resolution }. " +
        "requestedBy and toAsk list person ids; waitingOn lists { on, followUpOn }; followUpOf lists { taskId, kind }; relatesTo lists { projectId, taskId }. " +
        "Descriptions aren't included.",
      "projects",
      { projectId: "<project id>" },
    ),
  },
) {}

export const ProjectOutlineLive = ProjectOutline.toLayer(
  Effect.gen(function* () {
    const readProject = yield* projectReader;
    return Effect.fn(function* ({ projectId }) {
      const { project } = yield* readProject(projectId);
      return {
        project: { id: projectId, name: project.name },
        sections: project.sections.map((section) => ({
          id: section.sectionId,
          name: section.name,
        })),
        tasks: project.tasks.map((task) => {
          const completion = completionOf(task);
          return {
            id: task.taskId,
            title: task.title,
            status: task.status,
            priority: task.level,
            sectionId: task.sectionId,
            parentId: task.parentId,
            requestedBy: task.requestedBy,
            toAsk: task.toAsk,
            waitingOn: task.waitingOn,
            blockedBy: task.blockedBy,
            followUpOf: task.followUpOf,
            relatesTo: task.relatesTo,
            revisitOn: completion?.revisitOn ?? null,
            resolution: completion?.resolution ?? null,
          };
        }),
      };
    });
  }),
);
