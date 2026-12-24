import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { checkProjectAccess } from "../project/project-access.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { UserId } from "../user/user.id.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { TaskId } from "./task.id.ts";

export const DueRevisit = Schema.Struct({
  projectId: ProjectId,
  taskId: TaskId,
  title: Schema.NonEmptyString,
  parentId: Schema.NullOr(TaskId),
  revisitOn: FollowUpDate,
  outcome: Schema.NullOr(Schema.NonEmptyString),
});
type DueRevisit = typeof DueRevisit.Type;

const byRevisit = (a: DueRevisit, b: DueRevisit): number =>
  a.revisitOn === b.revisitOn ? 0 : a.revisitOn < b.revisitOn ? -1 : 1;

export class RevisitsDue extends Domain.Query(
  "RevisitsDue",
  {
    input: {
      spaceId: UserId,
      on: FollowUpDate.annotateKey({
        description: "Today, as YYYY-MM-DD in the user's timezone.",
      }),
    },
    success: Schema.Struct({ tasks: Schema.Array(DueRevisit) }),
    waitsFor: [ProjectList],
    middleware: [Session],
    rejects: [NoAccess],
  },
  {
    description: toolDescription(
      "The completed tasks to check again, across all your projects: each one whose revisitOn is on or before on, earliest revisitOn first. " +
        "Pass today's date in the user's timezone as on. Each task comes with its outcome. Nothing reminds anyone, so ask this to find them. " +
        "It answers { tasks }, each { projectId, taskId, title, parentId, revisitOn, outcome }.",
      { spaceId: "<your userId>", on: "<today, YYYY-MM-DD in the user's timezone>" },
    ),
  },
) {}

export const RevisitsDueLive = RevisitsDue.toLayer(
  Effect.gen(function* () {
    const projectLists = yield* ProjectList;
    const projects = yield* Project;
    return Effect.fn(function* ({ spaceId, on }) {
      yield* checkProjectAccess(spaceId);
      const summaries = Option.match(yield* projectLists.get(spaceId).pipe(Effect.orDie), {
        onNone: () => [],
        onSome: (l) => l.projects,
      });
      const tasks: Array<DueRevisit> = [];
      for (const { projectId } of summaries) {
        const project = yield* projects.get(projectKey(spaceId, projectId));
        if (project._tag !== "Active") continue;
        for (const task of project.tasks) {
          const revisitOn = task.completion?.revisitOn ?? null;
          if (task.status !== "completed" || revisitOn === null || revisitOn > on) continue;
          tasks.push({
            projectId,
            taskId: task.taskId,
            title: task.title,
            parentId: task.parentId,
            revisitOn,
            outcome: task.completion?.outcome ?? null,
          });
        }
      }
      return { tasks: tasks.toSorted(byRevisit) };
    });
  }),
);
