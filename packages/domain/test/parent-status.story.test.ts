import { describe, expect, it } from "@effect/vitest";
import type * as Domain from "@alchemy.run/domain";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { ReopenTask, TaskReopened } from "../src/task/reopen-task.command.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import type { Project } from "../src/project/project.aggregate.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { CreateTask, TaskCreated } from "../src/task/create-task.command.ts";
import { MoveTask, TaskMoved } from "../src/task/move-task.command.ts";
import { SectionCreated } from "../src/project/create-section.command.ts";
import { ForceNeedsReason } from "../src/task/force-needs-reason.rejection.ts";
import { TaskIsBlocked } from "../src/task/task-is-blocked.rejection.ts";
import { TaskHasOpenSubtasks } from "../src/task/task-has-open-subtasks.rejection.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import { StopTask, TaskStopped } from "../src/task/stop-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  banner,
  cites,
  citing,
  designSection,
  footer,
  hero,
  heroCopy,
  homepage,
  indexed,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const actor = anaInClaudeCode;
const done = "2027-06-01T10:00:00.000Z";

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

const completed = (taskId: TaskId) =>
  new TaskCompleted({
    resolution: "done",
    ...cites,
    taskId,
    completedAt: DateTime.makeUnsafe(done),
    actor,
  });

const thenOnly = (...events: ReadonlyArray<Domain.Aggregate.EventOf<typeof Project>>) =>
  [Story.then(anasWebsite, ...events), Story.then(anasWebsite)] as const;

const homepageTree = [
  Story.given(
    anasWebsite,
    websiteCreated,
    created(homepage),
    created(hero, homepage),
    created(heroCopy, hero),
    created(footer, homepage),
  ),
  Story.provide(CurrentActor, actor),
  citing,
  Story.clock(done),
] as const;

describe("CompleteTask on a task with subtasks", () => {
  it.effect("rejects it while any subtask, at any depth, isn't completed", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        completed(hero),
        new TaskStarted({ ...cites, taskId: heroCopy, actor }),
      ),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: homepage })),
      Story.rejected(
        new TaskHasOpenSubtasks({ taskId: homepage, openSubtasks: [heroCopy, footer] }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets a forced completion with a reason past, recording the subtasks it overrode", () =>
    story(
      ...homepageTree,
      Story.when(new CompleteTask({ ...cites, ...at, taskId: hero, force: true })),
      Story.rejected(
        new ForceNeedsReason({ taskId: hero, openBlockers: [], openSubtasks: [heroCopy] }),
      ),
      Story.when(
        new CompleteTask({ ...cites, ...at, taskId: hero, force: true, reason: "Copy dropped" }),
      ),
      ...thenOnly(
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: hero,
          completedAt: DateTime.makeUnsafe(done),
          overrodeOpenSubtasks: [heroCopy],
          actor,
          reason: "Copy dropped",
        }),
      ),
    ),
  );

  it.effect("goes past open blockers and open subtasks with one forced override", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: hero, blockerId: footer, actor }),
      ),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: hero })),
      Story.rejected(
        new TaskIsBlocked({ taskId: hero, openBlockers: [footer], openSubtasks: [heroCopy] }),
      ),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: hero, force: true })),
      Story.rejected(
        new ForceNeedsReason({ taskId: hero, openBlockers: [footer], openSubtasks: [heroCopy] }),
      ),
      Story.when(
        new CompleteTask({ ...cites, ...at, taskId: hero, force: true, reason: "Out of scope" }),
      ),
      ...thenOnly(
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: hero,
          completedAt: DateTime.makeUnsafe(done),
          overrodeBlockers: [footer],
          overrodeOpenSubtasks: [heroCopy],
          actor,
          reason: "Out of scope",
        }),
      ),
    ),
  );

  it.effect("completes it once every subtask is completed", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero), completed(footer)),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: homepage })),
      ...thenOnly(completed(homepage)),
    ),
  );
});

describe("CompleteTask's reply", () => {
  const complete = (taskId: TaskId, options: { force?: boolean; reason?: string } = {}) =>
    Story.when(new CompleteTask({ ...cites, ...at, taskId, ...options }));

  it.effect("names the parent once its last open subtask is completed", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero)),
      complete(footer),
      ...thenOnly(completed(footer)),
      Story.replied({ parentReady: { taskId: homepage, title: homepage } }),
    ),
  );

  it.effect("is null while another subtask of the parent, at any depth, isn't completed", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy)),
      complete(footer),
      ...thenOnly(completed(footer)),
      Story.replied({ parentReady: null }),
    ),
  );

  it.effect("is null for a task with no parent", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero), completed(footer)),
      complete(homepage),
      ...thenOnly(completed(homepage)),
      Story.replied({ parentReady: null }),
    ),
  );

  it.effect("is null when the parent was force-completed", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero), completed(homepage)),
      complete(footer),
      ...thenOnly(completed(footer)),
      Story.replied({ parentReady: null }),
    ),
  );

  it.effect("names only the direct parent, not a grandparent", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(footer)),
      complete(heroCopy),
      ...thenOnly(completed(heroCopy)),
      Story.replied({ parentReady: { taskId: hero, title: hero } }),
    ),
  );

  it.effect("is null after a forced completion that leaves the task's own subtasks open", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(footer)),
      complete(hero, { force: true, reason: "Copy dropped" }),
      ...thenOnly(
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: hero,
          completedAt: DateTime.makeUnsafe(done),
          overrodeOpenSubtasks: [heroCopy],
          actor,
          reason: "Copy dropped",
        }),
      ),
      Story.replied({ parentReady: null }),
    ),
  );
});

const allCompleted = Story.given(
  anasWebsite,
  completed(heroCopy),
  completed(hero),
  completed(footer),
  completed(homepage),
);
const why = { ...cites, reason: "Client wants changes" };
const reopenedVia = (taskId: TaskId, viaSubtaskId: TaskId) =>
  new TaskReopened({ ...why, taskId, viaSubtaskId, actor });

describe("A new or moved subtask under a completed ancestor", () => {
  it.effect("reopens every completed ancestor when the subtask is created", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero)),
      Story.when(
        new CreateTask({ ...why, ...at, taskId: banner, title: "Banner", parentId: heroCopy }),
      ),
      ...thenOnly(
        new TaskCreated({
          ...why,
          taskId: banner,
          title: "Banner",
          description: "",
          sectionId: null,
          parentId: heroCopy,
          actor,
        }),
        reopenedVia(heroCopy, banner),
        reopenedVia(hero, banner),
      ),
      Story.then(anasTaskIndex, indexed(banner)),
    ),
  );

  it.effect("reopens every completed ancestor when a task is moved under it", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero)),
      Story.when(new MoveTask({ ...why, ...at, taskId: footer, parentId: heroCopy })),
      ...thenOnly(
        new TaskMoved({ ...why, taskId: footer, sectionId: null, parentId: heroCopy, actor }),
        reopenedVia(heroCopy, footer),
        reopenedVia(hero, footer),
      ),
    ),
  );

  it.effect("reopens a completed ancestor when a task under it only changes section", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new SectionCreated({ ...cites, sectionId: designSection, name: "Design", actor }),
        completed(homepage),
      ),
      Story.when(new MoveTask({ ...why, ...at, taskId: footer, sectionId: designSection })),
      ...thenOnly(
        new TaskMoved({
          ...why,
          taskId: footer,
          sectionId: designSection,
          parentId: homepage,
          actor,
        }),
        reopenedVia(homepage, footer),
      ),
    ),
  );

  it.effect("reopens nothing when the new parent's chain has no completed task", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(footer)),
      Story.when(new MoveTask({ ...why, ...at, taskId: heroCopy, parentId: homepage })),
      ...thenOnly(
        new TaskMoved({ ...why, taskId: heroCopy, sectionId: null, parentId: homepage, actor }),
      ),
    ),
  );
});

describe("StartTask on a subtask", () => {
  const started = (taskId: TaskId, extra: { overrodeBlockers?: TaskId[] } = {}) =>
    new TaskStarted({ ...why, taskId, ...extra, actor });
  const startedVia = (taskId: TaskId, extra: { overrodeBlockers?: TaskId[] } = {}) =>
    new TaskStarted({ ...why, taskId, viaSubtaskId: heroCopy, ...extra, actor });
  const startHeroCopy = (force: { force?: boolean } = {}) =>
    Story.when(new StartTask({ ...why, ...at, taskId: heroCopy, ...force }));

  it.effect("starts every open ancestor, each crediting the subtask", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTree,
      startHeroCopy(),
      ...thenOnly(started(heroCopy), startedVia(hero), startedVia(homepage)),
      Story.query(TaskActivityLog, { taskId: homepage }, (log) => {
        expect(log.entries.at(-1)).toMatchObject({
          actor,
          reason: why.reason,
          outcome: {
            _tag: "Applied",
            event: { _tag: "TaskStarted", taskId: homepage, viaSubtaskId: heroCopy },
          },
        });
      }),
    ),
  );

  it.effect("leaves ancestors already in progress alone", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, new TaskStarted({ ...cites, taskId: hero, actor })),
      startHeroCopy(),
      ...thenOnly(started(heroCopy), startedVia(homepage)),
    ),
  );

  it.effect("reopens a completed ancestor, then starts it", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(hero)),
      startHeroCopy(),
      ...thenOnly(
        started(heroCopy),
        reopenedVia(hero, heroCopy),
        startedVia(hero),
        startedVia(homepage),
      ),
    ),
  );

  it.effect("needs a forced override when an ancestor it would start has an open blocker", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: homepage, blockerId: footer, actor }),
      ),
      startHeroCopy(),
      Story.rejected(new TaskIsBlocked({ taskId: homepage, openBlockers: [footer] })),
      Story.when(new StartTask({ ...cites, ...at, taskId: heroCopy, force: true })),
      Story.rejected(new ForceNeedsReason({ taskId: homepage, openBlockers: [footer] })),
      Story.then(anasWebsite),
      startHeroCopy({ force: true }),
      ...thenOnly(
        started(heroCopy),
        startedVia(hero),
        startedVia(homepage, { overrodeBlockers: [footer] }),
      ),
    ),
  );

  it.effect("names the task itself when both it and an ancestor are blocked", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: heroCopy, blockerId: footer, actor }),
        new BlockerAdded({ ...cites, taskId: homepage, blockerId: footer, actor }),
      ),
      startHeroCopy(),
      Story.rejected(new TaskIsBlocked({ taskId: heroCopy, openBlockers: [footer] })),
      Story.then(anasWebsite),
      startHeroCopy({ force: true }),
      ...thenOnly(
        started(heroCopy, { overrodeBlockers: [footer] }),
        startedVia(hero),
        startedVia(homepage, { overrodeBlockers: [footer] }),
      ),
    ),
  );

  it.effect("needs a forced override when a parent is blocked by the subtask being started", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: hero, blockerId: heroCopy, actor }),
      ),
      startHeroCopy(),
      Story.rejected(new TaskIsBlocked({ taskId: hero, openBlockers: [heroCopy] })),
      Story.then(anasWebsite),
      startHeroCopy({ force: true }),
      ...thenOnly(
        started(heroCopy),
        startedVia(hero, { overrodeBlockers: [heroCopy] }),
        startedVia(homepage),
      ),
    ),
  );

  it.effect("counts an ancestor it reopens as an open blocker", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: hero, blockerId: homepage, actor }),
        completed(homepage),
      ),
      startHeroCopy(),
      Story.rejected(new TaskIsBlocked({ taskId: hero, openBlockers: [homepage] })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("checks no blockers of ancestors already in progress", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        new BlockerAdded({ ...cites, taskId: homepage, blockerId: footer, actor }),
        new TaskStarted({ ...cites, taskId: homepage, actor }),
      ),
      startHeroCopy(),
      ...thenOnly(started(heroCopy), startedVia(hero)),
    ),
  );

  it.effect("leaves ancestors in progress when the subtask is stopped", () =>
    story(
      ...homepageTree,
      startHeroCopy(),
      ...thenOnly(started(heroCopy), startedVia(hero), startedVia(homepage)),
      Story.when(new StopTask({ ...why, ...at, taskId: heroCopy })),
      ...thenOnly(new TaskStopped({ ...why, taskId: heroCopy, actor })),
    ),
  );
});

describe("ReopenTask on a subtask", () => {
  it.effect("reopens every completed ancestor, each crediting the subtask", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTree,
      allCompleted,
      Story.when(new ReopenTask({ ...why, ...at, taskId: heroCopy })),
      ...thenOnly(
        new TaskReopened({ ...why, taskId: heroCopy, actor }),
        reopenedVia(hero, heroCopy),
        reopenedVia(homepage, heroCopy),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, (log) => {
        expect(log.entries.at(-1)?.outcome).toEqual({
          _tag: "Applied",
          event: { _tag: "TaskReopened", taskId: homepage, viaSubtaskId: heroCopy },
        });
      }),
    ),
  );

  it.effect("leaves ancestors that aren't completed alone", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, completed(heroCopy), completed(hero)),
      Story.when(new ReopenTask({ ...why, ...at, taskId: heroCopy })),
      ...thenOnly(
        new TaskReopened({ ...why, taskId: heroCopy, actor }),
        reopenedVia(hero, heroCopy),
      ),
    ),
  );
});
