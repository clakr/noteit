import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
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
  benInClaudeCode,
  buildTask,
  carla,
  cart,
  cites,
  citing,
  copyTask,
  delivery,
  designTask,
  footer,
  hero,
  heroCopy,
  homepage,
  launchTask,
  prices,
  shop,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const onCarla = { _tag: "Person", personId: carla } as const;

const at = { spaceId: ana, projectId: website };
const actor = anaInClaudeCode;

const created = (taskId: TaskId, parentId: TaskId | null = null) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: "",
    sectionId: null,
    parentId,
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
    created(designTask),
    created(buildTask),
    created(copyTask),
    created(launchTask),
    new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
    new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
    new BlockerAdded({ ...cites, taskId: launchTask, blockerId: copyTask, actor }),
    new WaitingOnAdded({ ...cites, taskId: copyTask, on: onCarla, followUpOn: null, actor }),
    new TaskPrioritySet({ ...cites, taskId: designTask, level: "p1", actor }),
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
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(result).toEqual({
          tasks: [
            {
              taskId: designTask,
              title: designTask,
              priority: "p1",
              sectionId: null,
              parentId: null,
              labels: [],
              openSubtasks: [],
            },
          ],
        });
      }),
    ),
  );

  it.effect("leaves out in-progress and completed tasks", () =>
    story(
      ...launchPlan,
      Story.when(new StartTask({ ...cites, ...at, taskId: designTask })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: designTask, actor })),
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(readyIds(result)).toEqual([]);
      }),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: designTask })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: designTask,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(readyIds(result)).toEqual([buildTask]);
      }),
    ),
  );

  it.effect("lists a ready task's open subtasks, at any depth and whatever holds them up", () =>
    story(
      ...launchPlan,
      Story.given(
        anasWebsite,
        created(homepage),
        created(hero, homepage),
        created(footer, homepage),
        created(heroCopy, hero),
        created(cart, homepage),
        created(prices, homepage),
        created(delivery, prices),
        new WaitingOnAdded({ ...cites, taskId: hero, on: onCarla, followUpOn: null, actor }),
        new BlockerAdded({ ...cites, taskId: footer, blockerId: designTask, actor }),
        new TaskStarted({ ...cites, taskId: cart, actor }),
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: prices,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(result.tasks.map((task) => [task.taskId, task.openSubtasks])).toEqual([
          [designTask, []],
          [homepage, [hero, footer, heroCopy, cart, delivery]],
          [heroCopy, []],
          [delivery, []],
        ]);
      }),
    ),
  );

  it.effect("rejects another user's project and a missing project", () =>
    story(
      ...launchPlan,
      Story.query(ReadyTasks, { projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ReadyTasks, { projectId: website }),
      Story.rejected(new NoSuchProject({ projectId: website })),
    ),
  );
});

describe("BlockedTasks", () => {
  it.effect("lists blocked tasks with their open blockers", () =>
    story(
      ...launchPlan,
      Story.query(BlockedTasks, { projectId: website }, (result) => {
        expect(result).toEqual({
          tasks: [
            {
              taskId: buildTask,
              title: buildTask,
              status: "open",
              sectionId: null,
              parentId: null,
              openBlockers: [{ taskId: designTask, title: designTask, status: "open" }],
            },
            {
              taskId: launchTask,
              title: launchTask,
              status: "open",
              sectionId: null,
              parentId: null,
              openBlockers: [
                { taskId: buildTask, title: buildTask, status: "open" },
                { taskId: copyTask, title: copyTask, status: "open" },
              ],
            },
          ],
        });
      }),
    ),
  );

  it.effect("rejects another user's project and a missing project", () =>
    story(
      ...launchPlan,
      Story.query(BlockedTasks, { projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(BlockedTasks, { projectId: website }),
      Story.rejected(new NoSuchProject({ projectId: website })),
    ),
  );
});

describe("Ready and blocked as the work moves", () => {
  it.effect("change as blockers complete and waits clear", () =>
    story(
      ...launchPlan,
      Story.query(ReadyTasks, { projectId: website }, (result) =>
        expect(readyIds(result)).toEqual([designTask]),
      ),

      Story.when(new CompleteTask({ ...cites, ...at, taskId: designTask })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: designTask,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) =>
        expect(readyIds(result)).toEqual([buildTask]),
      ),
      Story.query(BlockedTasks, { projectId: website }, (result) =>
        expect(blockedIds(result)).toEqual([
          { taskId: launchTask, openBlockers: [buildTask, copyTask] },
        ]),
      ),

      Story.when(new ClearWaitingOn({ ...cites, ...at, taskId: copyTask, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: copyTask, on: onCarla, actor }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) =>
        expect(readyIds(result)).toEqual([buildTask, copyTask]),
      ),

      Story.when(new CompleteTask({ ...cites, ...at, taskId: buildTask })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: buildTask,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: copyTask })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: copyTask,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) =>
        expect(readyIds(result)).toEqual([launchTask]),
      ),
      Story.query(BlockedTasks, { projectId: website }, (result) =>
        expect(blockedIds(result)).toEqual([]),
      ),

      Story.when(new ReopenTask({ ...cites, ...at, taskId: buildTask })),
      Story.then(anasWebsite, new TaskReopened({ ...cites, taskId: buildTask, actor })),
      Story.query(ReadyTasks, { projectId: website }, (result) =>
        expect(readyIds(result)).toEqual([buildTask]),
      ),
      Story.query(BlockedTasks, { projectId: website }, (result) =>
        expect(blockedIds(result)).toEqual([{ taskId: launchTask, openBlockers: [buildTask] }]),
      ),

      Story.when(new AddWaitingOn({ ...cites, ...at, taskId: buildTask, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: buildTask, on: onCarla, followUpOn: null, actor }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) =>
        expect(readyIds(result)).toEqual([]),
      ),
    ),
  );
});
