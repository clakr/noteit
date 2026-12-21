import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { PersonId } from "../src/people/person.id.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { BlockedTasks, type BlockedTasksResult } from "../src/task/blocked-tasks.query.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { AddWaitingOn, WaitingOnAdded } from "../src/task/add-waiting-on.command.ts";
import { ClearWaitingOn, WaitingOnCleared } from "../src/task/clear-waiting-on.command.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { ReadyTasks, type ReadyTasksResult } from "../src/task/ready-tasks.query.ts";
import { ReopenTask, TaskReopened } from "../src/task/reopen-task.command.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import { TaskPrioritySet } from "../src/task/set-task-priority.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasWebsite,
  ben,
  benInClaudeCode,
  shop,
  storyOptions,
  website,
  websiteCreated,
  cites,
  citing,
  storyStart,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const design = TaskId.make("t-design");
const build = TaskId.make("t-build");
const copy = TaskId.make("t-copy");
const launch = TaskId.make("t-launch");

const carla = PersonId.make("pe-carla");
const onCarla = { _tag: "Person", personId: carla } as const;

const at = { spaceId: ana, projectId: website };
const actor = anaInClaudeCode;

const created = (taskId: TaskId) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: "",
    sectionId: null,
    parentId: null,
    actor,
  });

const launchPlan = [
  Story.given(
    PeopleDirectory.ref(ana),
    new PersonCreated({ ...cites, personId: carla, name: "Carla Diaz", actor }),
  ),
  Story.given(
    anasWebsite,
    websiteCreated,
    created(design),
    created(build),
    created(copy),
    created(launch),
    new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
    new BlockerAdded({ ...cites, taskId: launch, blockerId: build, actor }),
    new BlockerAdded({ ...cites, taskId: launch, blockerId: copy, actor }),
    new WaitingOnAdded({ ...cites, taskId: copy, on: onCarla, followUpOn: null, actor }),
    new TaskPrioritySet({ ...cites, taskId: design, level: "p1", actor }),
  ),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(KnownPeople, [carla]),
] as const;

const readyIds = (result: ReadyTasksResult) => result.tasks.map((t) => t.taskId);
const blockedIds = (result: BlockedTasksResult) =>
  result.tasks.map((t) => ({
    taskId: t.taskId,
    openBlockers: t.openBlockers.map((b) => b.taskId),
  }));

describe("ReadyTasks", () => {
  it.effect("lists open tasks with no open blocker and nothing to wait on", () =>
    story(
      ...launchPlan,
      Story.query(ReadyTasks, at, (result) => {
        expect(result).toEqual({
          tasks: [
            { taskId: design, title: design, priority: "p1", sectionId: null, parentId: null },
          ],
        });
      }),
    ),
  );

  it.effect("leaves out in-progress and completed tasks", () =>
    story(
      ...launchPlan,
      Story.when(new StartTask({ ...cites, ...at, taskId: design })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: design, actor })),
      Story.query(ReadyTasks, at, (result) => {
        expect(readyIds(result)).toEqual([]);
      }),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: design })),
      Story.then(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: design, completedAt: storyStart, actor }),
      ),
      Story.query(ReadyTasks, at, (result) => {
        expect(readyIds(result)).toEqual([build]);
      }),
    ),
  );

  it.effect("rejects another user's space and a missing project", () =>
    story(
      ...launchPlan,
      Story.query(ReadyTasks, { ...at, projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ReadyTasks, at),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("BlockedTasks", () => {
  it.effect("lists blocked tasks with their open blockers", () =>
    story(
      ...launchPlan,
      Story.query(BlockedTasks, at, (result) => {
        expect(result).toEqual({
          tasks: [
            {
              taskId: build,
              title: build,
              status: "open",
              sectionId: null,
              parentId: null,
              openBlockers: [{ taskId: design, title: design, status: "open" }],
            },
            {
              taskId: launch,
              title: launch,
              status: "open",
              sectionId: null,
              parentId: null,
              openBlockers: [
                { taskId: build, title: build, status: "open" },
                { taskId: copy, title: copy, status: "open" },
              ],
            },
          ],
        });
      }),
    ),
  );

  it.effect("rejects another user's space and a missing project", () =>
    story(
      ...launchPlan,
      Story.query(BlockedTasks, { ...at, projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(BlockedTasks, at),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("Ready and blocked as the work moves", () => {
  it.effect("change as blockers complete and waits clear", () =>
    story(
      ...launchPlan,
      Story.query(ReadyTasks, at, (result) => expect(readyIds(result)).toEqual([design])),

      Story.when(new CompleteTask({ ...cites, ...at, taskId: design })),
      Story.then(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: design, completedAt: storyStart, actor }),
      ),
      Story.query(ReadyTasks, at, (result) => expect(readyIds(result)).toEqual([build])),
      Story.query(BlockedTasks, at, (result) =>
        expect(blockedIds(result)).toEqual([{ taskId: launch, openBlockers: [build, copy] }]),
      ),

      Story.when(new ClearWaitingOn({ ...cites, ...at, taskId: copy, on: onCarla })),
      Story.then(anasWebsite, new WaitingOnCleared({ ...cites, taskId: copy, on: onCarla, actor })),
      Story.query(ReadyTasks, at, (result) => expect(readyIds(result)).toEqual([build, copy])),

      Story.when(new CompleteTask({ ...cites, ...at, taskId: build })),
      Story.then(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: build, completedAt: storyStart, actor }),
      ),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: copy })),
      Story.then(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: copy, completedAt: storyStart, actor }),
      ),
      Story.query(ReadyTasks, at, (result) => expect(readyIds(result)).toEqual([launch])),
      Story.query(BlockedTasks, at, (result) => expect(blockedIds(result)).toEqual([])),

      Story.when(new ReopenTask({ ...cites, ...at, taskId: build })),
      Story.then(anasWebsite, new TaskReopened({ ...cites, taskId: build, actor })),
      Story.query(ReadyTasks, at, (result) => expect(readyIds(result)).toEqual([build])),
      Story.query(BlockedTasks, at, (result) =>
        expect(blockedIds(result)).toEqual([{ taskId: launch, openBlockers: [build] }]),
      ),

      Story.when(new AddWaitingOn({ ...cites, ...at, taskId: build, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: build, on: onCarla, followUpOn: null, actor }),
      ),
      Story.query(ReadyTasks, at, (result) => expect(readyIds(result)).toEqual([])),
    ),
  );
});
