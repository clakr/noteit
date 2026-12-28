import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoSuchPerson } from "../people/no-such-person.rejection.ts";
import { PeopleList } from "../people/people-list.view.ts";
import { PersonId } from "../people/person.id.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId } from "./task.id.ts";
import { currentSpace } from "../current-actor.context.ts";

export const WaitingTask = Schema.Struct({
  projectId: ProjectId,
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
  parentId: Schema.NullOr(TaskId),
  followUpOn: Schema.NullOr(FollowUpDate),
});
type WaitingTask = typeof WaitingTask.Type;

export const AskingTask = Schema.Struct({
  projectId: ProjectId,
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
  parentId: Schema.NullOr(TaskId),
});
type AskingTask = typeof AskingTask.Type;

export const PersonWaits = Schema.Struct({
  personId: PersonId,
  name: Schema.NonEmptyString,
  tasks: Schema.Array(WaitingTask),
  toAsk: Schema.Array(AskingTask),
});

const byFollowUp = (a: WaitingTask, b: WaitingTask): number =>
  a.followUpOn === b.followUpOn
    ? 0
    : a.followUpOn === null
      ? 1
      : b.followUpOn === null
        ? -1
        : a.followUpOn < b.followUpOn
          ? -1
          : 1;

export class WaitingByPerson extends Domain.Query(
  "WaitingByPerson",
  {
    input: { personId: Schema.optionalKey(PersonId) },
    success: Schema.Struct({ people: Schema.Array(PersonWaits) }),
    waitsFor: [PeopleList, ProjectList],
    middleware: [Session],
    rejects: [NoSuchPerson],
  },
  {
    description: toolDescription(
      "The tasks waiting on each person, and those with a question still to ask them, across all your projects, so you know whom to chase and what to ask. " +
        "Lists each person with at least one waiting task or task to ask that isn't completed, in your directory's order, with their tasks soonest followUpOn first and those with none last, " +
        "and their toAsk, each { projectId, taskId, title, status, parentId }, by project and then by the task's order in it. " +
        "Give a personId for just that person. Waits on text aren't included: ProjectOutline shows every task's waitingOn.",
      "people",
      { personId: "<person id, optional>" },
    ),
  },
) {}

export const WaitingByPersonLive = WaitingByPerson.toLayer(
  Effect.gen(function* () {
    const peopleLists = yield* PeopleList;
    const projectLists = yield* ProjectList;
    const projects = yield* Project;
    return Effect.fn(function* ({ personId }) {
      const spaceId = yield* currentSpace;
      const people = Option.match(yield* peopleLists.get(spaceId).pipe(Effect.orDie), {
        onNone: () => [],
        onSome: (l) => l.people,
      });
      const wanted =
        personId === undefined ? people : people.filter((p) => p.personId === personId);
      if (personId !== undefined && wanted.length === 0)
        return yield* new NoSuchPerson({ personId });

      const summaries = Option.match(yield* projectLists.get(spaceId).pipe(Effect.orDie), {
        onNone: () => [],
        onSome: (l) => l.projects,
      });
      const waits = new Map<PersonId, Array<WaitingTask>>();
      const asks = new Map<PersonId, Array<AskingTask>>();
      for (const { projectId } of summaries) {
        const project = yield* projects.get(projectKey(spaceId, projectId));
        if (project._tag !== "Active") continue;
        for (const task of project.tasks) {
          if (task.status === "completed") continue;
          for (const asked of task.toAsk) {
            asks.set(asked, [
              ...(asks.get(asked) ?? []),
              {
                projectId,
                taskId: task.taskId,
                title: task.title,
                status: task.status,
                parentId: task.parentId,
              },
            ]);
          }
          for (const wait of task.waitingOn) {
            if (wait.on._tag !== "Person") continue;
            const tasks = waits.get(wait.on.personId) ?? [];
            tasks.push({
              projectId,
              taskId: task.taskId,
              title: task.title,
              status: task.status,
              parentId: task.parentId,
              followUpOn: wait.followUpOn,
            });
            waits.set(wait.on.personId, tasks);
          }
        }
      }
      return {
        people: wanted.flatMap((person) => {
          const tasks = (waits.get(person.personId) ?? []).toSorted(byFollowUp);
          const toAsk = asks.get(person.personId) ?? [];
          return personId === undefined && tasks.length === 0 && toAsk.length === 0
            ? []
            : [{ ...person, tasks, toAsk }];
        }),
      };
    });
  }),
);
