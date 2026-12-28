import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { AddRelatesTo, RelatesToAdded } from "../src/task/add-relates-to.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { RelatedToItself } from "../src/task/related-to-itself.rejection.ts";
import {
  NotRelatedTo,
  RelatesToRemoved,
  RemoveRelatesTo,
} from "../src/task/remove-relates-to.command.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  blog,
  checkout,
  cites,
  citing,
  footer,
  homepage,
  indexed,
  missingTask,
  shop,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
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

const toCheckout = { projectId: shop, taskId: checkout };
const toHomepage = { projectId: website, taskId: homepage };
const toFooter = { projectId: website, taskId: footer };

const twoProjects = [
  Story.given(anasWebsite, websiteCreated, created(homepage), created(footer)),
  Story.given(anasShop, new ProjectCreated({ ...cites, name: "Shop", actor }), created(checkout)),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

describe("AddRelatesTo", () => {
  it.effect("links two tasks across projects, on both sides", () =>
    story(
      ...twoProjects,
      Story.when(new AddRelatesTo({ ...cites, ...onHomepage, related: toCheckout })),
      Story.then(
        anasWebsite,
        new RelatesToAdded({ ...cites, taskId: homepage, related: toCheckout, actor }),
      ),
      Story.then(
        anasShop,
        new RelatesToAdded({ ...cites, taskId: checkout, related: toHomepage, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks.map(({ id, relatesTo }) => ({ id, relatesTo }))).toEqual([
          { id: homepage, relatesTo: [toCheckout] },
          { id: footer, relatesTo: [] },
        ]);
      }),
      Story.query(ProjectOutline, { projectId: shop }, (outline) => {
        expect(outline.tasks[0]?.relatesTo).toEqual([toHomepage]);
      }),
    ),
  );

  it.effect("links two tasks in the same project", () =>
    story(
      ...twoProjects,
      Story.when(new AddRelatesTo({ ...cites, ...onHomepage, related: toFooter })),
      Story.then(
        anasWebsite,
        new RelatesToAdded({ ...cites, taskId: homepage, related: toFooter, actor }),
        new RelatesToAdded({ ...cites, taskId: footer, related: toHomepage, actor }),
      ),
    ),
  );

  it.effect("records nothing for a link already there, from either side", () =>
    story(
      ...twoProjects,
      Story.given(
        anasWebsite,
        new RelatesToAdded({ ...cites, taskId: homepage, related: toCheckout, actor }),
      ),
      Story.given(
        anasShop,
        new RelatesToAdded({ ...cites, taskId: checkout, related: toHomepage, actor }),
      ),
      Story.when(new AddRelatesTo({ ...cites, ...onHomepage, related: toCheckout })),
      Story.then(anasWebsite),
      Story.when(
        new AddRelatesTo({
          ...cites,
          spaceId: ana,
          projectId: shop,
          taskId: checkout,
          related: toHomepage,
        }),
      ),
      Story.then(anasShop),
    ),
  );

  it.effect("enforces nothing: a related task still starts and completes freely", () =>
    story(
      ...twoProjects,
      Story.given(
        anasWebsite,
        new RelatesToAdded({ ...cites, taskId: homepage, related: toCheckout, actor }),
      ),
      Story.given(
        anasShop,
        new RelatesToAdded({ ...cites, taskId: checkout, related: toHomepage, actor }),
      ),
      Story.when(new StartTask({ ...onHomepage, ...cites })),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: homepage, actor })),
    ),
  );

  it.effect("accepts a completed related task as a late note, and rejects a completed task", () =>
    story(
      Story.given(anasTaskIndex, indexed(checkout, shop), indexed(homepage)),
      ...twoProjects,
      Story.given(
        anasShop,
        new TaskCompleted({ resolution: "done", ...cites, taskId: checkout, actor }),
      ),
      Story.when(new AddRelatesTo({ ...cites, ...onHomepage, related: toCheckout })),
      Story.then(
        anasWebsite,
        new RelatesToAdded({ ...cites, taskId: homepage, related: toCheckout, actor }),
      ),
      Story.then(
        anasShop,
        new RelatesToAdded({ ...cites, taskId: checkout, related: toHomepage, late: true, actor }),
      ),
      Story.query(TaskActivityLog, { taskId: checkout }, (page) => {
        expect(page.entries.at(-1)?.outcome).toMatchObject({ late: true });
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).not.toHaveProperty("late");
      }),
      Story.when(
        new AddRelatesTo({
          ...cites,
          spaceId: ana,
          projectId: shop,
          taskId: checkout,
          related: toFooter,
        }),
      ),
      Story.rejected(new TaskIsCompleted({ taskId: checkout })),
    ),
  );

  it.effect(
    "rejects a task related to itself, and a missing task or project on either side",
    () => {
      return story(
        ...twoProjects,
        Story.when(new AddRelatesTo({ ...cites, ...onHomepage, related: toHomepage })),
        Story.rejected(new RelatedToItself({ taskId: homepage })),
        Story.when(
          new AddRelatesTo({
            ...cites,
            ...onHomepage,
            related: { projectId: blog, taskId: missingTask },
          }),
        ),
        Story.rejected(new NoSuchProject({ projectId: blog })),
        Story.when(
          new AddRelatesTo({
            ...cites,
            ...onHomepage,
            related: { projectId: shop, taskId: missingTask },
          }),
        ),
        Story.rejected(new NoSuchTask({ taskId: missingTask })),
        Story.when(new AddRelatesTo({ ...cites, ...at, taskId: missingTask, related: toCheckout })),
        Story.rejected(new NoSuchTask({ taskId: missingTask })),
        Story.when(
          new AddRelatesTo({
            ...cites,
            ...at,
            projectId: blog,
            taskId: missingTask,
            related: toCheckout,
          }),
        ),
        Story.rejected(new NoSuchProject({ projectId: blog })),
        Story.then(anasWebsite),
        Story.then(anasShop),
      );
    },
  );

  it.effect("rejects another user's space", () =>
    story(
      ...twoProjects,
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new AddRelatesTo({ ...cites, ...onHomepage, related: toCheckout })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );

  it.effect("shows in both tasks' activity logs", () =>
    story(
      Story.given(anasTaskIndex, indexed(checkout, shop)),
      ...twoProjects,
      Story.when(
        new AddRelatesTo({ ...cites, ...onHomepage, related: toCheckout, reason: "Same copy" }),
      ),
      Story.then(
        anasWebsite,
        new RelatesToAdded({
          ...cites,
          taskId: homepage,
          related: toCheckout,
          actor,
          reason: "Same copy",
        }),
      ),
      Story.then(
        anasShop,
        new RelatesToAdded({
          ...cites,
          taskId: checkout,
          related: toHomepage,
          actor,
          reason: "Same copy",
        }),
      ),
      Story.query(TaskActivityLog, { taskId: checkout }, (page) => {
        expect(page.entries.at(-1)).toMatchObject({
          reason: "Same copy",
          outcome: {
            _tag: "Applied",
            event: { _tag: "RelatesToAdded", taskId: checkout, related: toHomepage },
          },
        });
      }),
    ),
  );
});

describe("RemoveRelatesTo", () => {
  const linked = [
    ...twoProjects,
    Story.given(
      anasWebsite,
      new RelatesToAdded({ ...cites, taskId: homepage, related: toCheckout, actor }),
      new RelatesToAdded({ ...cites, taskId: homepage, related: toFooter, actor }),
      new RelatesToAdded({ ...cites, taskId: footer, related: toHomepage, actor }),
    ),
    Story.given(
      anasShop,
      new RelatesToAdded({ ...cites, taskId: checkout, related: toHomepage, actor }),
    ),
  ] as const;

  it.effect("removes a link from both sides, from either one", () =>
    story(
      ...linked,
      Story.when(
        new RemoveRelatesTo({
          ...cites,
          spaceId: ana,
          projectId: shop,
          taskId: checkout,
          related: toHomepage,
        }),
      ),
      Story.then(
        anasShop,
        new RelatesToRemoved({ ...cites, taskId: checkout, related: toHomepage, actor }),
      ),
      Story.then(
        anasWebsite,
        new RelatesToRemoved({ ...cites, taskId: homepage, related: toCheckout, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.relatesTo).toEqual([toFooter]);
      }),
      Story.when(new RemoveRelatesTo({ ...cites, ...onHomepage, related: toFooter })),
      Story.then(
        anasWebsite,
        new RelatesToRemoved({ ...cites, taskId: homepage, related: toFooter, actor }),
        new RelatesToRemoved({ ...cites, taskId: footer, related: toHomepage, actor }),
      ),
    ),
  );

  it.effect("rejects a link the task doesn't have, listing the ones it has", () =>
    story(
      ...linked,
      Story.when(new RemoveRelatesTo({ ...cites, ...at, taskId: footer, related: toCheckout })),
      Story.rejected(
        new NotRelatedTo({ taskId: footer, related: toCheckout, relatesTo: [toHomepage] }),
      ),
    ),
  );

  it.effect("rejects a completed task and another user's space", () =>
    story(
      ...linked,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new RemoveRelatesTo({ ...cites, ...onHomepage, related: toCheckout })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new RemoveRelatesTo({ ...cites, ...at, taskId: footer, related: toHomepage })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});
