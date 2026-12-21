import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { AddBlocker, BlockerAdded, BlocksCycle } from "../src/task/add-blocker.command.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { ForceNeedsReason } from "../src/task/force-needs-reason.rejection.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { TaskReopened } from "../src/task/reopen-task.command.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import { TaskIsBlocked } from "../src/task/task-is-blocked.rejection.ts";
import { RelatedToItself } from "../src/task/related-to-itself.rejection.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { TaskNotInProject } from "../src/task/task-not-in-project.rejection.ts";
import { BlockerRemoved, NotBlockedBy, RemoveBlocker } from "../src/task/remove-blocker.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasWebsite,
  ben,
  benInClaudeCode,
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
const launch = TaskId.make("t-launch");
const checkout = TaskId.make("t-checkout");

const at = { spaceId: ana, projectId: website };
const onBuild = { ...at, taskId: build };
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

const threeTasks = [
  Story.given(anasWebsite, websiteCreated, created(design), created(build), created(launch)),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

describe("AddBlocker", () => {
  it.effect("records that one task blocks another in the same project", () =>
    story(
      ...threeTasks,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: build, blockerId: design })),
      Story.then(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
      ),
      Story.query(ProjectOutline, at, (outline) => {
        expect(outline.tasks.map(({ id, blockedBy }) => ({ id, blockedBy }))).toEqual([
          { id: design, blockedBy: [] },
          { id: build, blockedBy: [design] },
          { id: launch, blockedBy: [] },
        ]);
      }),
    ),
  );

  it.effect("records nothing for a blocker the task already has", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: build, blockerId: design })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a blocker in another project, pointing to relatesTo", () =>
    story(
      ...threeTasks,
      Story.given(
        anasShop,
        new ProjectCreated({ ...cites, name: "Shop", actor }),
        created(checkout),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: build, blockerId: checkout })),
      Story.rejected(new TaskNotInProject({ taskId: checkout, projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task blocking itself", () =>
    story(
      ...threeTasks,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: build, blockerId: build })),
      Story.rejected(new RelatedToItself({ taskId: build })),
    ),
  );

  it.effect("rejects a blocker that would close a cycle, naming the cycle", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
        new BlockerAdded({ ...cites, taskId: launch, blockerId: build, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: design, blockerId: launch })),
      Story.rejected(
        new BlocksCycle({ taskId: design, blockerId: launch, cycle: [design, build, launch] }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: design, blockerId: build })),
      Story.rejected(new BlocksCycle({ taskId: design, blockerId: build, cycle: [design, build] })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("checks cycles through completed blockers too", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
        new TaskCompleted({ ...cites, taskId: build, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: design, blockerId: build })),
      Story.rejected(new BlocksCycle({ taskId: design, blockerId: build, cycle: [design, build] })),
    ),
  );

  it.effect(
    "accepts a completed blocker as a late note, and rejects a completed blocked task",
    () =>
      story(
        ...threeTasks,
        Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: design, actor })),
        Story.when(new AddBlocker({ ...cites, ...at, taskId: build, blockerId: design })),
        Story.then(
          anasWebsite,
          new BlockerAdded({ ...cites, taskId: build, blockerId: design, late: true, actor }),
        ),
        Story.query(TaskActivityLog, { ...at, taskId: design }, (page) => {
          expect(page.entries.at(-1)?.outcome).toMatchObject({
            link: { relation: "blocks", taskId: build },
            late: true,
          });
        }),
        Story.query(TaskActivityLog, onBuild, (page) => {
          expect(page.entries.at(-1)?.outcome).not.toHaveProperty("late");
        }),
        Story.when(new AddBlocker({ ...cites, ...at, taskId: design, blockerId: launch })),
        Story.rejected(new TaskIsCompleted({ taskId: design })),
      ),
  );

  it.effect("rejects a missing task and another user's space", () =>
    story(
      ...threeTasks,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: checkout, blockerId: design })),
      Story.rejected(new NoSuchTask({ taskId: checkout })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: build, blockerId: design })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("Starting or completing a blocked task", () => {
  const buildBlockedByDesign = [
    ...threeTasks,
    Story.given(
      anasWebsite,
      new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
    ),
  ] as const;

  it.effect("rejects starting or completing it while a blocker is open or in progress", () =>
    story(
      ...buildBlockedByDesign,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: build, blockerId: launch, actor }),
      ),
      Story.when(new StartTask({ ...onBuild, ...cites })),
      Story.rejected(new TaskIsBlocked({ taskId: build, openBlockers: [design, launch] })),
      Story.given(anasWebsite, new TaskStarted({ ...cites, taskId: design, actor })),
      Story.when(new CompleteTask({ ...onBuild, ...cites })),
      Story.rejected(new TaskIsBlocked({ taskId: build, openBlockers: [design, launch] })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets it move once every blocker is completed", () =>
    story(
      ...buildBlockedByDesign,
      Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: design, actor })),
      Story.when(new StartTask({ ...onBuild, ...cites })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: build, actor })),
      Story.when(new CompleteTask({ ...onBuild, ...cites })),
      Story.then(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: build, completedAt: storyStart, actor }),
      ),
    ),
  );

  it.effect("blocks it again when its blocker is reopened", () =>
    story(
      ...buildBlockedByDesign,
      Story.given(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: design, actor }),
        new TaskReopened({ ...cites, taskId: design, actor }),
      ),
      Story.when(new StartTask({ ...onBuild, ...cites })),
      Story.rejected(new TaskIsBlocked({ taskId: build, openBlockers: [design] })),
    ),
  );

  it.effect("lets a forced write with a reason past, recording the blockers it overrode", () =>
    story(
      ...buildBlockedByDesign,
      Story.when(
        new StartTask({ ...cites, ...onBuild, force: true, reason: "Design signed off verbally" }),
      ),
      Story.then(
        anasWebsite,
        new TaskStarted({
          ...cites,
          taskId: build,
          overrodeBlockers: [design],
          actor,
          reason: "Design signed off verbally",
        }),
      ),
      Story.when(
        new CompleteTask({ ...cites, ...onBuild, force: true, reason: "Shipped behind a flag" }),
      ),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          ...cites,
          taskId: build,
          completedAt: storyStart,
          overrodeBlockers: [design],
          actor,
          reason: "Shipped behind a flag",
        }),
      ),
      Story.query(TaskActivityLog, onBuild, (page) => {
        expect(page.entries.slice(2).map(({ reason, outcome }) => ({ reason, outcome }))).toEqual([
          {
            reason: "Design signed off verbally",
            outcome: {
              _tag: "Applied",
              event: { _tag: "TaskStarted", taskId: build, overrodeBlockers: [design] },
            },
          },
          {
            reason: "Shipped behind a flag",
            outcome: {
              _tag: "Applied",
              event: { _tag: "TaskCompleted", taskId: build, overrodeBlockers: [design] },
            },
          },
        ]);
      }),
    ),
  );

  it.effect("rejects a forced write with no reason", () =>
    story(
      ...buildBlockedByDesign,
      Story.when(new StartTask({ ...cites, ...onBuild, force: true })),
      Story.rejected(new ForceNeedsReason({ taskId: build, openBlockers: [design] })),
      Story.when(new CompleteTask({ ...cites, ...onBuild, force: true })),
      Story.rejected(new ForceNeedsReason({ taskId: build, openBlockers: [design] })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("records no override when a forced write has nothing to override", () =>
    story(
      ...threeTasks,
      Story.when(new StartTask({ ...cites, ...onBuild, force: true })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: build, actor })),
    ),
  );
});

describe("A blocks link in the activity log", () => {
  it.effect("shows on both tasks, each saying which way it points", () =>
    story(
      ...threeTasks,
      Story.when(
        new AddBlocker({
          ...cites,
          ...at,
          taskId: build,
          blockerId: design,
          reason: "Needs specs",
        }),
      ),
      Story.then(
        anasWebsite,
        new BlockerAdded({
          ...cites,
          taskId: build,
          blockerId: design,
          actor,
          reason: "Needs specs",
        }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: build, blockerId: design })),
      Story.then(
        anasWebsite,
        new BlockerRemoved({ ...cites, taskId: build, blockerId: design, actor }),
      ),
      Story.query(TaskActivityLog, onBuild, (page) => {
        expect(page.entries.slice(1).map(({ reason, outcome }) => ({ reason, outcome }))).toEqual([
          {
            reason: "Needs specs",
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerAdded", taskId: build, blockerId: design },
              link: { relation: "blocked by", taskId: design },
            },
          },
          {
            reason: undefined,
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerRemoved", taskId: build, blockerId: design },
              link: { relation: "blocked by", taskId: design },
            },
          },
        ]);
      }),
      Story.query(TaskActivityLog, { ...at, taskId: design }, (page) => {
        expect(page.entries.slice(1).map(({ reason, outcome }) => ({ reason, outcome }))).toEqual([
          {
            reason: "Needs specs",
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerAdded", taskId: build, blockerId: design },
              link: { relation: "blocks", taskId: build },
            },
          },
          {
            reason: undefined,
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerRemoved", taskId: build, blockerId: design },
              link: { relation: "blocks", taskId: build },
            },
          },
        ]);
      }),
      Story.query(TaskActivityLog, { ...at, taskId: launch }, (page) => {
        expect(page.entries).toHaveLength(1);
      }),
    ),
  );

  it.effect("keeps a forced override in the started task's log only", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: build, blockerId: design, actor }),
      ),
      Story.when(new StartTask({ ...cites, ...onBuild, force: true, reason: "Agreed on a call" })),
      Story.then(
        anasWebsite,
        new TaskStarted({
          ...cites,
          taskId: build,
          overrodeBlockers: [design],
          actor,
          reason: "Agreed on a call",
        }),
      ),
      Story.query(TaskActivityLog, { ...at, taskId: design }, (page) => {
        expect(
          page.entries.map(({ outcome }) =>
            outcome._tag === "Applied" ? outcome.event["_tag"] : outcome.command,
          ),
        ).toEqual(["TaskCreated", "BlockerAdded"]);
      }),
    ),
  );
});

describe("RemoveBlocker", () => {
  it.effect("removes one blocker, leaving the others", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: launch, blockerId: design, actor }),
        new BlockerAdded({ ...cites, taskId: launch, blockerId: build, actor }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launch, blockerId: design })),
      Story.then(
        anasWebsite,
        new BlockerRemoved({ ...cites, taskId: launch, blockerId: design, actor }),
      ),
      Story.query(ProjectOutline, at, (outline) => {
        expect(outline.tasks[2]?.blockedBy).toEqual([build]);
      }),
    ),
  );

  it.effect("rejects a blocker the task doesn't have, listing the ones it has", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: launch, blockerId: build, actor }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launch, blockerId: design })),
      Story.rejected(new NotBlockedBy({ taskId: launch, blockerId: design, blockedBy: [build] })),
    ),
  );

  it.effect("rejects a completed task and another user's space", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: launch, blockerId: build, actor }),
        new TaskCompleted({ ...cites, taskId: launch, actor }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launch, blockerId: build })),
      Story.rejected(new TaskIsCompleted({ taskId: launch })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launch, blockerId: build })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});
