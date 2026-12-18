import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Noteit, NoteitHandlers } from "../src/noteit.model.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { SectionCreated } from "../src/project/create-section.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { NoSuchSection } from "../src/project/no-such-section.rejection.ts";
import { SectionId } from "../src/project/section.id.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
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
  anasWebsite,
  ben,
  benInClaudeCode,
  shop,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, { layer: NoteitHandlers });

const design = SectionId.make("s-design");
const build = SectionId.make("s-build");
const homepage = TaskId.make("t-homepage");
const hero = TaskId.make("t-hero");
const heroCopy = TaskId.make("t-hero-copy");
const footer = TaskId.make("t-footer");
const checkout = TaskId.make("t-checkout");

const at = { spaceId: ana, projectId: website };
const actor = anaInClaudeCode;

const designCreated = new SectionCreated({ sectionId: design, name: "Design", actor });
const buildCreated = new SectionCreated({ sectionId: build, name: "Build", actor });
const created = (
  taskId: TaskId,
  placement: { sectionId?: SectionId; parentId?: TaskId; description?: string } = {},
) =>
  new TaskCreated({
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

/** A website project with two sections and a homepage task. */
const website_ = [websiteCreated, designCreated, buildCreated, created(homepage)] as const;

describe("CreateTask", () => {
  it.effect("creates an open, untriaged task with a Markdown description and a section", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated),
      Story.provide(CurrentActor, actor),
      Story.when(
        new CreateTask({
          ...at,
          taskId: homepage,
          title: "Homepage",
          description: "Build the **homepage**.",
          sectionId: design,
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskCreated({
          taskId: homepage,
          title: "Homepage",
          description: "Build the **homepage**.",
          sectionId: design,
          parentId: null,
          actor,
        }),
      ),
      Story.query(UntriagedTasks, at, {
        tasks: [
          {
            taskId: homepage,
            title: "Homepage",
            status: "open",
            sectionId: design,
            parentId: null,
          },
        ],
      }),
    ),
  );

  it.effect("creates a task with no section and no description", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.when(new CreateTask({ ...at, taskId: homepage, title: "t-homepage" })),
      Story.then(anasWebsite, created(homepage)),
    ),
  );

  it.effect("creates subtasks at any depth, each in a section independent of its parent's", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated, buildCreated),
      Story.provide(CurrentActor, actor),
      Story.when(
        new CreateTask({ ...at, taskId: homepage, title: "t-homepage", sectionId: build }),
      ),
      Story.when(
        new CreateTask({
          ...at,
          taskId: hero,
          title: "t-hero",
          parentId: homepage,
          sectionId: design,
        }),
      ),
      Story.when(new CreateTask({ ...at, taskId: heroCopy, title: "t-hero-copy", parentId: hero })),
      Story.then(
        anasWebsite,
        created(homepage, { sectionId: build }),
        created(hero, { parentId: homepage, sectionId: design }),
        created(heroCopy, { parentId: hero }),
      ),
    ),
  );

  it.effect("rejects a parent that isn't in the same project", () =>
    story(
      Story.given(anasShop, new ProjectCreated({ name: "Shop", actor }), created(checkout)),
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.when(new CreateTask({ ...at, taskId: hero, title: "Hero", parentId: checkout })),
      Story.rejected(new NoSuchParentTask({ parentId: checkout })),
      Story.then(anasWebsite),
      Story.then(anasShop),
    ),
  );

  it.effect("rejects a section that isn't in the project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.when(new CreateTask({ ...at, taskId: hero, title: "Hero", sectionId: design })),
      Story.rejected(new NoSuchSection({ sectionId: design })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task in a project that doesn't exist", () =>
    story(
      Story.provide(CurrentActor, actor),
      Story.when(new CreateTask({ ...at, taskId: hero, title: "Hero" })),
      Story.rejected(new NoSuchProject({ projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task in another user's project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(new CreateTask({ ...at, taskId: hero, title: "Planted" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("treats a retry with the same commandId and the same id as the same write", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.when(new CreateTask({ ...at, taskId: homepage, title: "t-homepage" }), {
        commandId: "c-1",
      }),
      Story.then(anasWebsite, created(homepage)),
      Story.when(new CreateTask({ ...at, taskId: homepage, title: "t-homepage" }), {
        commandId: "c-1",
      }),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a new command that reuses a task id", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      Story.when(new CreateTask({ ...at, taskId: homepage, title: "Another" }), {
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
      Story.given(anasWebsite, ...website_, created(hero, { sectionId: design })),
      Story.provide(CurrentActor, actor),
      Story.when(new MoveTask({ ...at, taskId: hero, sectionId: build })),
      Story.then(
        anasWebsite,
        new TaskMoved({ taskId: hero, sectionId: build, parentId: null, actor }),
      ),
      Story.when(new MoveTask({ ...at, taskId: hero, parentId: homepage })),
      Story.then(
        anasWebsite,
        new TaskMoved({ taskId: hero, sectionId: build, parentId: homepage, actor }),
      ),
      Story.when(new MoveTask({ ...at, taskId: hero, sectionId: null, parentId: null })),
      Story.then(
        anasWebsite,
        new TaskMoved({ taskId: hero, sectionId: null, parentId: null, actor }),
      ),
    ),
  );

  it.effect("rejects a parent or a section from outside the project", () =>
    story(
      Story.given(anasShop, new ProjectCreated({ name: "Shop", actor }), created(checkout)),
      Story.given(anasWebsite, websiteCreated, created(hero)),
      Story.provide(CurrentActor, actor),
      Story.when(new MoveTask({ ...at, taskId: hero, parentId: checkout })),
      Story.rejected(new NoSuchParentTask({ parentId: checkout })),
      Story.when(new MoveTask({ ...at, taskId: hero, sectionId: design })),
      Story.rejected(new NoSuchSection({ sectionId: design })),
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
      Story.when(new MoveTask({ ...at, taskId: homepage, parentId: homepage })),
      Story.rejected(new TaskUnderItself({ taskId: homepage, parentId: homepage })),
      Story.when(new MoveTask({ ...at, taskId: homepage, parentId: heroCopy })),
      Story.rejected(new TaskUnderItself({ taskId: homepage, parentId: heroCopy })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects moving a task that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.when(new MoveTask({ ...at, taskId: hero, parentId: null })),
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
      Story.when(
        new EditTask({
          ...at,
          taskId: homepage,
          title: "Homepage v2",
          description: "## Second draft",
        }),
      ),
      Story.then(
        anasWebsite,
        new TaskRetitled({ taskId: homepage, title: "Homepage v2", actor: anaInOpenCode }),
        new TaskDescriptionEdited({
          taskId: homepage,
          description: "## Second draft",
          previousDescription: "First draft",
          actor: anaInOpenCode,
        }),
      ),
      Story.when(new EditTask({ ...at, taskId: homepage, description: "Third draft" })),
      Story.then(
        anasWebsite,
        new TaskDescriptionEdited({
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
      Story.when(new EditTask({ ...at, taskId: hero, title: "Hero" })),
      Story.rejected(new NoSuchTask({ taskId: hero })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects editing another user's task", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(new EditTask({ ...at, taskId: homepage, title: "Mine" })),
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
      Story.when(new StartTask({ ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskStarted({ taskId: homepage, actor })),
      Story.when(new StopTask({ ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskStopped({ taskId: homepage, actor })),
      Story.when(new StartTask({ ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskStarted({ taskId: homepage, actor })),
      Story.when(new CompleteTask({ ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskCompleted({ taskId: homepage, actor })),
    ),
  );

  it.effect("completes a task straight from open", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      Story.when(new CompleteTask({ ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskCompleted({ taskId: homepage, actor })),
    ),
  );

  it.effect("rejects starting a task that is already in progress", () =>
    story(
      Story.given(
        anasWebsite,
        websiteCreated,
        created(homepage),
        new TaskStarted({ taskId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      Story.when(new StartTask({ ...at, taskId: homepage })),
      Story.rejected(new TaskNotOpen({ taskId: homepage, status: "in progress" })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects stopping a task that is open", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      Story.when(new StopTask({ ...at, taskId: homepage })),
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
        new TaskCompleted({ taskId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      Story.when(new EditTask({ ...at, taskId: homepage, title: "Changed" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new EditTask({ ...at, taskId: homepage, description: "Changed" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new MoveTask({ ...at, taskId: homepage, sectionId: design })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new SetTaskPriority({ ...at, taskId: homepage, level: "p1" })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new StartTask({ ...at, taskId: homepage })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new StopTask({ ...at, taskId: homepage })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new CompleteTask({ ...at, taskId: homepage })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.then(anasWebsite),
      Story.when(new ReopenTask({ ...at, taskId: homepage })),
      Story.then(anasWebsite, new TaskReopened({ taskId: homepage, actor })),
      Story.when(new EditTask({ ...at, taskId: homepage, title: "Changed" })),
      Story.then(anasWebsite, new TaskRetitled({ taskId: homepage, title: "Changed", actor })),
    ),
  );

  it.effect("rejects reopening a task that isn't completed", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      Story.when(new ReopenTask({ ...at, taskId: homepage })),
      Story.rejected(new TaskNotCompleted({ taskId: homepage, status: "open" })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a status change on a task that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.when(new StartTask({ ...at, taskId: hero })),
      Story.rejected(new NoSuchTask({ taskId: hero })),
      Story.when(new CompleteTask({ ...at, taskId: hero })),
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
        created(hero, { parentId: homepage, sectionId: design }),
        created(footer),
        created(heroCopy),
        new TaskCompleted({ taskId: heroCopy, actor }),
      ),
      Story.provide(CurrentActor, actor),
      Story.query(UntriagedTasks, at, {
        tasks: [
          untriaged(homepage),
          untriaged(hero, { parentId: homepage, sectionId: design }),
          untriaged(footer),
        ],
      }),
      Story.when(new SetTaskPriority({ ...at, taskId: homepage, level: "p1" })),
      Story.then(anasWebsite, new TaskPrioritySet({ taskId: homepage, level: "p1", actor })),
      Story.when(new SetTaskPriority({ ...at, taskId: footer, level: "p3" })),
      Story.then(anasWebsite, new TaskPrioritySet({ taskId: footer, level: "p3", actor })),
      Story.when(new SetTaskPriority({ ...at, taskId: footer, level: "p2" })),
      Story.then(anasWebsite, new TaskPrioritySet({ taskId: footer, level: "p2", actor })),
      Story.query(UntriagedTasks, at, {
        tasks: [untriaged(hero, { parentId: homepage, sectionId: design })],
      }),
    ),
  );

  it.effect("rejects a level outside the p1 to p3 scale", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      Story.when(new SetTaskPriority({ ...at, taskId: homepage, level: "high" })),
      Story.rejected(new LevelNotInScale({ level: "high", scale: ["p1", "p2", "p3"] })),
      Story.when(new SetTaskPriority({ ...at, taskId: homepage, level: "untriaged" })),
      Story.rejected(new LevelNotInScale({ level: "untriaged", scale: ["p1", "p2", "p3"] })),
      Story.then(anasWebsite),
      Story.query(UntriagedTasks, at, { tasks: [untriaged(homepage)] }),
    ),
  );

  it.effect("rejects listing untriaged tasks of a missing project or another user's", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(homepage)),
      Story.provide(CurrentActor, actor),
      Story.query(UntriagedTasks, { spaceId: ana, projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.query(UntriagedTasks, at),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});
