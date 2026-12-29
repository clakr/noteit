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
import { CompletionCycle } from "../src/task/completion-cycle.rejection.ts";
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
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  buildTask,
  checkout,
  cites,
  citing,
  designTask,
  indexed,
  launchTask,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onBuild = { ...at, taskId: buildTask };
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

const threeTasks = [
  Story.given(
    anasWebsite,
    websiteCreated,
    created(designTask),
    created(buildTask),
    created(launchTask),
  ),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

describe("AddBlocker", () => {
  it.effect("records that one task blocks another in the same project", () =>
    story(
      ...threeTasks,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: designTask })),
      Story.then(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks.map(({ id, blockedBy }) => ({ id, blockedBy }))).toEqual([
          { id: designTask, blockedBy: [] },
          { id: buildTask, blockedBy: [designTask] },
          { id: launchTask, blockedBy: [] },
        ]);
      }),
    ),
  );

  it.effect("records nothing for a blocker the task already has", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: designTask })),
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
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: checkout })),
      Story.rejected(new TaskNotInProject({ taskId: checkout, projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task blocking itself", () =>
    story(
      ...threeTasks,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: buildTask })),
      Story.rejected(new RelatedToItself({ taskId: buildTask })),
    ),
  );

  it.effect("rejects a blocker that would close a cycle, naming the cycle", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: launchTask })),
      Story.rejected(
        new BlocksCycle({
          taskId: designTask,
          blockerId: launchTask,
          cycle: [designTask, buildTask, launchTask],
        }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: buildTask })),
      Story.rejected(
        new BlocksCycle({
          taskId: designTask,
          blockerId: buildTask,
          cycle: [designTask, buildTask],
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("checks cycles through completed blockers too", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: buildTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: buildTask })),
      Story.rejected(
        new BlocksCycle({
          taskId: designTask,
          blockerId: buildTask,
          cycle: [designTask, buildTask],
        }),
      ),
    ),
  );

  it.effect(
    "accepts a completed blocker as a late note, and rejects a completed blocked task",
    () =>
      story(
        Story.given(anasTaskIndex, indexed(designTask), indexed(buildTask)),
        ...threeTasks,
        Story.given(
          anasWebsite,
          new TaskCompleted({ resolution: "done", ...cites, taskId: designTask, actor }),
        ),
        Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: designTask })),
        Story.then(
          anasWebsite,
          new BlockerAdded({
            ...cites,
            taskId: buildTask,
            blockerId: designTask,
            late: true,
            actor,
          }),
        ),
        Story.query(TaskActivityLog, { taskId: designTask }, (page) => {
          expect(page.entries.at(-1)?.outcome).toMatchObject({
            link: { relation: "blocks", taskId: buildTask },
            late: true,
          });
        }),
        Story.query(TaskActivityLog, { taskId: buildTask }, (page) => {
          expect(page.entries.at(-1)?.outcome).not.toHaveProperty("late");
        }),
        Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: launchTask })),
        Story.rejected(new TaskIsCompleted({ taskId: designTask })),
      ),
  );

  it.effect("rejects a missing task and another user's space", () =>
    story(
      ...threeTasks,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: checkout, blockerId: designTask })),
      Story.rejected(new NoSuchTask({ taskId: checkout })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: designTask })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("AddBlocker in a loop of blockers and subtasks", () => {
  const given = (...events: ReadonlyArray<TaskCreated | BlockerAdded | TaskCompleted>) =>
    [
      Story.given(anasWebsite, websiteCreated, ...events),
      Story.provide(CurrentActor, actor),
      citing,
    ] as const;

  it.effect("rejects a subtask blocked by its parent, naming the loop", () =>
    story(
      ...given(created(launchTask), created(buildTask, launchTask)),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: launchTask })),
      Story.rejected(
        new CompletionCycle({
          taskId: buildTask,
          cycle: [
            { taskId: buildTask, needs: "blocker" },
            { taskId: launchTask, needs: "subtask" },
          ],
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("records nothing for a blocker the task already has inside a stored loop", () =>
    story(
      ...given(
        created(launchTask),
        created(buildTask, launchTask),
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: launchTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: launchTask })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a subtask blocked by a task further up its parent chain", () =>
    story(
      ...given(created(launchTask), created(buildTask, launchTask), created(designTask, buildTask)),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: launchTask })),
      Story.rejected(
        new CompletionCycle({
          taskId: designTask,
          cycle: [
            { taskId: designTask, needs: "blocker" },
            { taskId: launchTask, needs: "subtask" },
            { taskId: buildTask, needs: "subtask" },
          ],
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a subtask blocked by a task its parent blocks", () =>
    story(
      ...given(
        created(launchTask),
        created(buildTask),
        created(designTask, buildTask),
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: launchTask })),
      Story.rejected(
        new CompletionCycle({
          taskId: designTask,
          cycle: [
            { taskId: designTask, needs: "blocker" },
            { taskId: launchTask, needs: "blocker" },
            { taskId: buildTask, needs: "subtask" },
          ],
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("counts completed tasks in the loop", () =>
    story(
      ...given(
        created(launchTask),
        created(buildTask),
        created(designTask, buildTask),
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: launchTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: designTask, blockerId: launchTask })),
      Story.rejected(
        new CompletionCycle({
          taskId: designTask,
          cycle: [
            { taskId: designTask, needs: "blocker" },
            { taskId: launchTask, needs: "blocker" },
            { taskId: buildTask, needs: "subtask" },
          ],
        }),
      ),
    ),
  );

  it.effect("still rejects a loop made only of blockers with BlocksCycle", () =>
    story(
      ...given(
        created(launchTask),
        created(buildTask, launchTask),
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
      ),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: buildTask, blockerId: launchTask })),
      Story.rejected(
        new BlocksCycle({
          taskId: buildTask,
          blockerId: launchTask,
          cycle: [buildTask, launchTask],
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("accepts a parent blocked by its own subtask", () =>
    story(
      ...given(created(launchTask), created(buildTask, launchTask)),
      Story.when(new AddBlocker({ ...cites, ...at, taskId: launchTask, blockerId: buildTask })),
      Story.then(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
      ),
    ),
  );
});

describe("Starting or completing a blocked task", () => {
  const buildBlockedByDesign = [
    ...threeTasks,
    Story.given(
      anasWebsite,
      new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
    ),
  ] as const;

  it.effect("rejects starting or completing it while a blocker is open or in progress", () =>
    story(
      ...buildBlockedByDesign,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: launchTask, actor }),
      ),
      Story.when(new StartTask({ ...onBuild, ...cites })),
      Story.rejected(
        new TaskIsBlocked({ taskId: buildTask, openBlockers: [designTask, launchTask] }),
      ),
      Story.given(anasWebsite, new TaskStarted({ ...cites, taskId: designTask, actor })),
      Story.when(new CompleteTask({ ...onBuild, ...cites })),
      Story.rejected(
        new TaskIsBlocked({ taskId: buildTask, openBlockers: [designTask, launchTask] }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets it move once every blocker is completed", () =>
    story(
      ...buildBlockedByDesign,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: designTask, actor }),
      ),
      Story.when(new StartTask({ ...onBuild, ...cites })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: buildTask, actor })),
      Story.when(new CompleteTask({ ...onBuild, ...cites })),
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
    ),
  );

  it.effect("blocks it again when its blocker is reopened", () =>
    story(
      ...buildBlockedByDesign,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: designTask, actor }),
        new TaskReopened({ ...cites, taskId: designTask, actor }),
      ),
      Story.when(new StartTask({ ...onBuild, ...cites })),
      Story.rejected(new TaskIsBlocked({ taskId: buildTask, openBlockers: [designTask] })),
    ),
  );

  it.effect("lets a forced write with a reason past, recording the blockers it overrode", () =>
    story(
      Story.given(anasTaskIndex, indexed(buildTask)),
      ...buildBlockedByDesign,
      Story.when(
        new StartTask({ ...cites, ...onBuild, force: true, reason: "Design signed off verbally" }),
      ),
      Story.then(
        anasWebsite,
        new TaskStarted({
          ...cites,
          taskId: buildTask,
          overrodeBlockers: [designTask],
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
          resolution: "done",
          ...cites,
          taskId: buildTask,
          completedAt: storyStart,
          overrodeBlockers: [designTask],
          actor,
          reason: "Shipped behind a flag",
        }),
      ),
      Story.query(TaskActivityLog, { taskId: buildTask }, (page) => {
        expect(page.entries.slice(2).map(({ reason, outcome }) => ({ reason, outcome }))).toEqual([
          {
            reason: "Design signed off verbally",
            outcome: {
              _tag: "Applied",
              event: { _tag: "TaskStarted", taskId: buildTask, overrodeBlockers: [designTask] },
            },
          },
          {
            reason: "Shipped behind a flag",
            outcome: {
              _tag: "Applied",
              event: {
                _tag: "TaskCompleted",
                taskId: buildTask,
                resolution: "done",
                overrodeBlockers: [designTask],
              },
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
      Story.rejected(new ForceNeedsReason({ taskId: buildTask, openBlockers: [designTask] })),
      Story.when(new CompleteTask({ ...cites, ...onBuild, force: true })),
      Story.rejected(new ForceNeedsReason({ taskId: buildTask, openBlockers: [designTask] })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("records no override when a forced write has nothing to override", () =>
    story(
      ...threeTasks,
      Story.when(new StartTask({ ...cites, ...onBuild, force: true })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: buildTask, actor })),
    ),
  );
});

describe("A blocks link in the activity log", () => {
  it.effect("shows on both tasks, each saying which way it points", () =>
    story(
      Story.given(anasTaskIndex, indexed(buildTask), indexed(designTask), indexed(launchTask)),
      ...threeTasks,
      Story.when(
        new AddBlocker({
          ...cites,
          ...at,
          taskId: buildTask,
          blockerId: designTask,
          reason: "Needs specs",
        }),
      ),
      Story.then(
        anasWebsite,
        new BlockerAdded({
          ...cites,
          taskId: buildTask,
          blockerId: designTask,
          actor,
          reason: "Needs specs",
        }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: buildTask, blockerId: designTask })),
      Story.then(
        anasWebsite,
        new BlockerRemoved({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
      ),
      Story.query(TaskActivityLog, { taskId: buildTask }, (page) => {
        expect(page.entries.slice(1).map(({ reason, outcome }) => ({ reason, outcome }))).toEqual([
          {
            reason: "Needs specs",
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerAdded", taskId: buildTask, blockerId: designTask },
              link: { relation: "blocked by", taskId: designTask },
            },
          },
          {
            reason: undefined,
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerRemoved", taskId: buildTask, blockerId: designTask },
              link: { relation: "blocked by", taskId: designTask },
            },
          },
        ]);
      }),
      Story.query(TaskActivityLog, { taskId: designTask }, (page) => {
        expect(page.entries.slice(1).map(({ reason, outcome }) => ({ reason, outcome }))).toEqual([
          {
            reason: "Needs specs",
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerAdded", taskId: buildTask, blockerId: designTask },
              link: { relation: "blocks", taskId: buildTask },
            },
          },
          {
            reason: undefined,
            outcome: {
              _tag: "Applied",
              event: { _tag: "BlockerRemoved", taskId: buildTask, blockerId: designTask },
              link: { relation: "blocks", taskId: buildTask },
            },
          },
        ]);
      }),
      Story.query(TaskActivityLog, { taskId: launchTask }, (page) => {
        expect(page.entries).toHaveLength(1);
      }),
    ),
  );

  it.effect("keeps a forced override in the started task's log only", () =>
    story(
      Story.given(anasTaskIndex, indexed(designTask)),
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: buildTask, blockerId: designTask, actor }),
      ),
      Story.when(new StartTask({ ...cites, ...onBuild, force: true, reason: "Agreed on a call" })),
      Story.then(
        anasWebsite,
        new TaskStarted({
          ...cites,
          taskId: buildTask,
          overrodeBlockers: [designTask],
          actor,
          reason: "Agreed on a call",
        }),
      ),
      Story.query(TaskActivityLog, { taskId: designTask }, (page) => {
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
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: designTask, actor }),
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launchTask, blockerId: designTask })),
      Story.then(
        anasWebsite,
        new BlockerRemoved({ ...cites, taskId: launchTask, blockerId: designTask, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[2]?.blockedBy).toEqual([buildTask]);
      }),
    ),
  );

  it.effect("rejects a blocker the task doesn't have, listing the ones it has", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launchTask, blockerId: designTask })),
      Story.rejected(
        new NotBlockedBy({ taskId: launchTask, blockerId: designTask, blockedBy: [buildTask] }),
      ),
    ),
  );

  it.effect("rejects a completed task and another user's space", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: launchTask, blockerId: buildTask, actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: launchTask, actor }),
      ),
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launchTask, blockerId: buildTask })),
      Story.rejected(new TaskIsCompleted({ taskId: launchTask })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new RemoveBlocker({ ...cites, ...at, taskId: launchTask, blockerId: buildTask })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});
