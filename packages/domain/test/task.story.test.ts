import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { SectionCreated } from "../src/project/create-section.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { NoSuchSection } from "../src/project/no-such-section.rejection.ts";
import { SectionId } from "../src/project/section.id.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { CompletionCycle } from "../src/task/completion-cycle.rejection.ts";
import { CreateTask, TaskAlreadyExists, TaskCreated } from "../src/task/create-task.command.ts";
import { EditTask, TaskDescriptionEdited, TaskRetitled } from "../src/task/edit-task.command.ts";
import { MoveTask, TaskMoved, TaskUnderItself } from "../src/task/move-task.command.ts";
import { NoSuchParentTask } from "../src/task/no-such-parent-task.rejection.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ReopenTask, TaskNotCompleted, TaskReopened } from "../src/task/reopen-task.command.ts";
import {
  LevelNotInScale,
  SetTaskPriority,
  TaskPrioritySet,
} from "../src/task/set-task-priority.command.ts";
import { StartTask, TaskNotOpen, TaskStarted } from "../src/task/start-task.command.ts";
import { StopTask, TaskNotInProgress, TaskStopped } from "../src/task/stop-task.command.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UntriagedTasks } from "../src/task/untriaged-tasks.query.ts";
import {
  ana,
  anaInClaudeCode,
  anaInOpenCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  buildSection,
  checkout,
  cites,
  citing,
  designSection,
  footer,
  hero,
  heroCopy,
  homepage,
  indexed,
  shop,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const actor = anaInClaudeCode;

const designCreated = new SectionCreated({
  ...cites,
  sectionId: designSection,
  name: "Design",
  actor,
});
const buildCreated = new SectionCreated({
  ...cites,
  sectionId: buildSection,
  name: "Build",
  actor,
});
const created = (
  taskId: TaskId,
  placement: { sectionId?: SectionId; parentId?: TaskId; description?: string } = {},
) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: placement.description ?? "",
    sectionId: placement.sectionId ?? null,
    parentId: placement.parentId ?? null,
    actor,
  });

const untriaged = (
  taskId: TaskId,
  placement: { sectionId?: SectionId; parentId?: TaskId } = {},
) => ({
  taskId,
  title: taskId,
  status: "open" as const,
  sectionId: placement.sectionId ?? null,
  parentId: placement.parentId ?? null,
});

const website_ = [websiteCreated, designCreated, buildCreated, created(homepage)] as const;

describe("CreateTask", () => {
  it.effect("creates an open, untriaged task with a Markdown description and a section", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new CreateTask({
          ...cites,
          ...at,
          taskId: homepage,
          title: "Homepage",
          description: "Build the **homepage**.",
          sectionId: designSection,
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskCreated({
          ...cites,
          taskId: homepage,
          title: "Homepage",
          description: "Build the **homepage**.",
          sectionId: designSection,
          parentId: null,
          actor,
        }),
      ),
      Story.then(anasTaskIndex, indexed(homepage)),
      Story.query(
        UntriagedTasks,
        { projectId: website },
        {
          tasks: [
            {
              taskId: homepage,
              title: "Homepage",
              status: "open",
              sectionId: designSection,
              parentId: null,
            },
          ],
        },
      ),
    ),
  );

  it.effect("creates a task with no section and no description", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new CreateTask({ ...cites, ...at, taskId: homepage, title: homepage })),
      Story.then(anasWebsite, created(homepage)),
      Story.then(anasTaskIndex, indexed(homepage)),
    ),
  );

  it.effect("creates subtasks at any depth, each in a section independent of its parent's", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated, buildCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new CreateTask({
          ...cites,
          ...at,
          taskId: homepage,
          title: homepage,
          sectionId: buildSection,
        }),
      ),
      Story.when(
        new CreateTask({
          ...cites,
          ...at,
          taskId: hero,
          title: hero,
          parentId: homepage,
          sectionId: designSection,
        }),
      ),
      Story.when(
        new CreateTask({ ...cites, ...at, taskId: heroCopy, title: heroCopy, parentId: hero }),
      ),
      Story.then(
        anasWebsite,
        created(homepage, { sectionId: buildSection }),
        created(hero, { parentId: homepage, sectionId: designSection }),
        created(heroCopy, { parentId: hero }),
      ),
      Story.then(anasTaskIndex, indexed(homepage), indexed(hero), indexed(heroCopy)),
    ),
  );

  it.effect("rejects a parent that isn't in the same project", () =>
    story(
      Story.given(
        anasShop,
        new ProjectCreated({ ...cites, name: "Shop", actor }),
        created(checkout),
      ),
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new CreateTask({ ...cites, ...at, taskId: hero, title: "Hero", parentId: checkout }),
      ),
      Story.rejected(new NoSuchParentTask({ parentId: checkout })),
      Story.then(anasWebsite),
      Story.then(anasShop),
    ),
  );

  it.effect("rejects a section that isn't in the project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new CreateTask({ ...cites, ...at, taskId: hero, title: "Hero", sectionId: designSection }),
      ),
      Story.rejected(new NoSuchSection({ sectionId: designSection })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task in a project that doesn't exist", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new CreateTask({ ...cites, ...at, taskId: hero, title: "Hero" })),
      Story.rejected(new NoSuchProject({ projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task in another user's project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new CreateTask({ ...cites, ...at, taskId: hero, title: "Planted" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("treats a retry with the same commandId and the same id as the same write", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new CreateTask({ ...cites, ...at, taskId: homepage, title: homepage }), {
        commandId: "c-1",
      }),
      Story.then(anasWebsite, created(homepage)),
      Story.then(anasTaskIndex, indexed(homepage)),
      Story.when(new CreateTask({ ...cites, ...at, taskId: homepage, title: homepage }), {
        commandId: "c-1",
      }),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a new command that reuses a task id", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new CreateTask({ ...cites, ...at, taskId: homepage, title: "Another" }), {
        commandId: "c-2",
      }),
      Story.rejected(new TaskAlreadyExists({ taskId: homepage })),
      Story.then(anasWebsite),
    ),
  );
});

describe("MoveTask", () => {
  it.effect("moves a task to another section and another parent within its project", () =>
    story(
      Story.given(anasWebsite, ...website_, created(hero, { sectionId: designSection })),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, sectionId: buildSection })),
      Story.then(
        anasWebsite,
        new TaskMoved({ ...cites, taskId: hero, sectionId: buildSection, parentId: null, actor }),
      ),
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, parentId: homepage })),
      Story.then(
        anasWebsite,
        new TaskMoved({
          ...cites,
          taskId: hero,
          sectionId: buildSection,
          parentId: homepage,
          actor,
        }),
      ),
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, sectionId: null, parentId: null })),
      Story.then(
        anasWebsite,
        new TaskMoved({ ...cites, taskId: hero, sectionId: null, parentId: null, actor }),
      ),
    ),
  );

  it.effect("rejects a parent or a section from outside the project", () =>
    story(
      Story.given(
        anasShop,
        new ProjectCreated({ ...cites, name: "Shop", actor }),
        created(checkout),
      ),
      Story.given(anasWebsite, websiteCreated, created(hero)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, parentId: checkout })),
      Story.rejected(new NoSuchParentTask({ parentId: checkout })),
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, sectionId: designSection })),
      Story.rejected(new NoSuchSection({ sectionId: designSection })),
      Story.then(anasWebsite),
      Story.then(anasShop),
    ),
  );

  it.effect("rejects moving a task under itself or one of its own subtasks", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero, { parentId: homepage }),
        created(heroCopy, { parentId: hero }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: homepage, parentId: homepage })),
      Story.rejected(new TaskUnderItself({ taskId: homepage, parentId: homepage })),
      Story.when(new MoveTask({ ...cites, ...at, taskId: homepage, parentId: heroCopy })),
      Story.rejected(new TaskUnderItself({ taskId: homepage, parentId: heroCopy })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a move that closes a loop of blockers and subtasks, naming the loop", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero),
        new BlockerAdded({ ...cites, taskId: hero, blockerId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, parentId: homepage })),
      Story.rejected(
        new CompletionCycle({
          taskId: hero,
          cycle: [
            { taskId: hero, needs: "blocker" },
            { taskId: homepage, needs: "subtask" },
          ],
        }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("moves a task inside a stored loop to another section, or to the top level", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero, { parentId: homepage }),
        new BlockerAdded({ ...cites, taskId: hero, blockerId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, sectionId: buildSection })),
      Story.then(
        anasWebsite,
        new TaskMoved({
          ...cites,
          taskId: hero,
          sectionId: buildSection,
          parentId: homepage,
          actor,
        }),
      ),
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, parentId: null })),
      Story.then(
        anasWebsite,
        new TaskMoved({ ...cites, taskId: hero, sectionId: buildSection, parentId: null, actor }),
      ),
    ),
  );

  it.effect("moves a task inside a stored loop under a parent outside the loop", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero, { parentId: homepage }),
        created(footer),
        new BlockerAdded({ ...cites, taskId: hero, blockerId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: homepage, parentId: footer })),
      Story.then(
        anasWebsite,
        new TaskMoved({ ...cites, taskId: homepage, sectionId: null, parentId: footer, actor }),
      ),
    ),
  );

  it.effect("moves a task under a task it blocks", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero),
        new BlockerAdded({ ...cites, taskId: homepage, blockerId: hero, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, parentId: homepage })),
      Story.then(
        anasWebsite,
        new TaskMoved({ ...cites, taskId: hero, sectionId: null, parentId: homepage, actor }),
      ),
    ),
  );

  it.effect("rejects moving a task that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new MoveTask({ ...cites, ...at, taskId: hero, parentId: null })),
      Story.rejected(new NoSuchTask({ taskId: hero })),
      Story.then(anasWebsite),
    ),
  );
});

describe("EditTask", () => {
  it.effect("edits the title and the Markdown description, keeping the previous description", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage, { description: "First draft" })),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(
        new EditTask({
          ...cites,
          ...at,
          taskId: homepage,
          title: "Homepage v2",
          description: "## Second draft",
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskRetitled({
          ...cites,
          taskId: homepage,
          title: "Homepage v2",
          actor: anaInOpenCode,
        }),
        new TaskDescriptionEdited({
          ...cites,
          taskId: homepage,
          description: "## Second draft",
          previousDescription: "First draft",
          actor: anaInOpenCode,
        }),
      ),
      Story.when(new EditTask({ ...cites, ...at, taskId: homepage, description: "Third draft" })),
      Story.then(
        anasWebsite,
        new TaskDescriptionEdited({
          ...cites,
          taskId: homepage,
          description: "Third draft",
          previousDescription: "## Second draft",
          actor: anaInOpenCode,
        }),
      ),
    ),
  );

  it.effect("rejects editing a task that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new EditTask({ ...cites, ...at, taskId: hero, title: "Hero" })),
      Story.rejected(new NoSuchTask({ taskId: hero })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects editing another user's task", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new EditTask({ ...cites, ...at, taskId: homepage, title: "Mine" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("Task status", () => {
  it.effect("starts an open task, stops it, starts it again and completes it", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new StartTask({ ...cites, ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: homepage, actor })),
      Story.when(new StopTask({ ...cites, ...at, taskId: homepage, reason: "Started by mistake" })),
      Story.then(
        anasWebsite,
        new TaskStopped({ ...cites, taskId: homepage, reason: "Started by mistake", actor }),
      ),
      Story.when(new StartTask({ ...cites, ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: homepage, actor })),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: homepage })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: homepage,
          completedAt: storyStart,
          actor,
        }),
      ),
    ),
  );

  it.effect("completes a task straight from open", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new CompleteTask({ ...cites, ...at, taskId: homepage })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: homepage,
          completedAt: storyStart,
          actor,
        }),
      ),
    ),
  );

  it.effect("rejects starting a task that is already in progress", () =>
    story(
      Story.given(
        anasWebsite,
        websiteCreated,
        created(homepage),
        new TaskStarted({ ...cites, taskId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new StartTask({ ...cites, ...at, taskId: homepage })),
      Story.rejected(new TaskNotOpen({ taskId: homepage, status: "in progress" })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects stopping a task that is open", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new StopTask({ ...cites, ...at, taskId: homepage, reason: "Started by mistake" })),
      Story.rejected(new TaskNotInProgress({ taskId: homepage, status: "open" })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects every change to a completed task until it is reopened", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero),
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new EditTask({ ...cites, ...at, taskId: homepage, title: "Changed" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new EditTask({ ...cites, ...at, taskId: homepage, description: "Changed" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new MoveTask({ ...cites, ...at, taskId: homepage, sectionId: designSection })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new SetTaskPriority({ ...cites, ...at, taskId: homepage, level: "p1" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new StartTask({ ...cites, ...at, taskId: homepage })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new StopTask({ ...cites, ...at, taskId: homepage, reason: "Started by mistake" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: homepage })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.then(anasWebsite),
      Story.when(new ReopenTask({ ...cites, ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskReopened({ ...cites, taskId: homepage, actor })),
      Story.when(new EditTask({ ...cites, ...at, taskId: homepage, title: "Changed" })),
      Story.then(
        anasWebsite,
        new TaskRetitled({ ...cites, taskId: homepage, title: "Changed", actor }),
      ),
    ),
  );

  it.effect("rejects reopening a task that isn't completed", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new ReopenTask({ ...cites, ...at, taskId: homepage })),
      Story.rejected(new TaskNotCompleted({ taskId: homepage, status: "open" })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a status change on a task that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new StartTask({ ...cites, ...at, taskId: hero })),
      Story.rejected(new NoSuchTask({ taskId: hero })),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: hero })),
      Story.rejected(new NoSuchTask({ taskId: hero })),
      Story.then(anasWebsite),
    ),
  );
});

describe("Priority", () => {
  it.effect("starts new tasks untriaged, sets p1 to p3, and lists what is still untriaged", () =>
    story(
      Story.given(
        anasWebsite,
        ...website_,
        created(hero, { parentId: homepage, sectionId: designSection }),
        created(footer),
        created(heroCopy),
        new TaskCompleted({ resolution: "done", ...cites, taskId: heroCopy, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(
        UntriagedTasks,
        { projectId: website },
        {
          tasks: [
            untriaged(homepage),
            untriaged(hero, { parentId: homepage, sectionId: designSection }),
            untriaged(footer),
          ],
        },
      ),
      Story.when(new SetTaskPriority({ ...cites, ...at, taskId: homepage, level: "p1" })),
      Story.then(
        anasWebsite,
        new TaskPrioritySet({ ...cites, taskId: homepage, level: "p1", actor }),
      ),
      Story.when(new SetTaskPriority({ ...cites, ...at, taskId: footer, level: "p3" })),
      Story.then(
        anasWebsite,
        new TaskPrioritySet({ ...cites, taskId: footer, level: "p3", actor }),
      ),
      Story.when(new SetTaskPriority({ ...cites, ...at, taskId: footer, level: "p2" })),
      Story.then(
        anasWebsite,
        new TaskPrioritySet({ ...cites, taskId: footer, level: "p2", actor }),
      ),
      Story.query(
        UntriagedTasks,
        { projectId: website },
        {
          tasks: [untriaged(hero, { parentId: homepage, sectionId: designSection })],
        },
      ),
    ),
  );

  it.effect("rejects a level outside the p1 to p3 scale", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new SetTaskPriority({ ...cites, ...at, taskId: homepage, level: "high" })),
      Story.rejected(new LevelNotInScale({ level: "high", scale: ["p1", "p2", "p3"] })),
      Story.when(new SetTaskPriority({ ...cites, ...at, taskId: homepage, level: "untriaged" })),
      Story.rejected(new LevelNotInScale({ level: "untriaged", scale: ["p1", "p2", "p3"] })),
      Story.then(anasWebsite),
      Story.query(UntriagedTasks, { projectId: website }, { tasks: [untriaged(homepage)] }),
    ),
  );

  it.effect("rejects listing untriaged tasks of a missing project or another user's", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(UntriagedTasks, { projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(UntriagedTasks, { projectId: website }),
      Story.rejected(new NoSuchProject({ projectId: website })),
    ),
  );
});
