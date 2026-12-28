import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { completionOf, Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { Resolution } from "./resolution.ts";
import { TaskId } from "./task.id.ts";
import { currentSpace } from "../current-actor.context.ts";

export const DueRevisit = Schema.Struct({
  projectId: ProjectId,
  taskId: TaskId,
  title: Schema.NonEmptyString,
  parentId: Schema.NullOr(TaskId),
  revisitOn: FollowUpDate,
  outcome: Schema.NullOr(Schema.NonEmptyString),
  resolution: Resolution,
});
type DueRevisit = typeof DueRevisit.Type;

const byRevisit = (a: DueRevisit, b: DueRevisit): number =>
  a.revisitOn === b.revisitOn ? 0 : a.revisitOn < b.revisitOn ? -1 : 1;

export class RevisitsDue extends Domain.Query(
  "RevisitsDue",
  {
    input: {
      on: FollowUpDate.annotateKey({
        description: "Today, as YYYY-MM-DD in the user's timezone.",
      }),
    },
    success: Schema.Struct({ tasks: Schema.Array(DueRevisit) }),
    waitsFor: [ProjectList],
    middleware: [Session],
  },
  {
    description: toolDescription(
      "The completed tasks to check again, across all your projects: each one whose revisitOn is on or before on, earliest revisitOn first. " +
        "Pass today's date in the user's timezone as on. Each task comes with its outcome and resolution. Nothing reminds anyone, so ask this to find them. " +
        "It answers { tasks }, each { projectId, taskId, title, parentId, revisitOn, outcome, resolution }.",
      "tasks",
      { on: "<today, YYYY-MM-DD in the user's timezone>" },
    ),
  },
) {}

export const RevisitsDueLive = RevisitsDue.toLayer(
  Effect.gen(function* () {
    const projectLists = yield* ProjectList;
    const projects = yield* Project;
    return Effect.fn(function* ({ on }) {
      const spaceId = yield* currentSpace;
      const summaries = Option.match(yield* projectLists.get(spaceId).pipe(Effect.orDie), {
        onNone: () => [],
        onSome: (l) => l.projects,
      });
      const tasks: Array<DueRevisit> = [];
      for (const { projectId } of summaries) {
        const project = yield* projects.get(projectKey(spaceId, projectId));
        if (project._tag !== "Active") continue;
        for (const task of project.tasks) {
          const completion = completionOf(task);
          if (completion === null) continue;
          const { revisitOn, outcome, resolution } = completion;
          if (revisitOn === null || revisitOn > on) continue;
          tasks.push({
            projectId,
            taskId: task.taskId,
            title: task.title,
            parentId: task.parentId,
            revisitOn,
            outcome,
            resolution,
          });
        }
      }
      return { tasks: tasks.toSorted(byRevisit) };
    });
  }),
);
