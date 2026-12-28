import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { Outline, ProjectOutline } from "../src/project/project-outline.query.ts";
import { AddFollowUpOf, FollowUpOfAdded } from "../src/task/add-follow-up-of.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { RelatedToItself } from "../src/task/related-to-itself.rejection.ts";
import {
  FollowUpOfRemoved,
  NotFollowUpOf,
  RemoveFollowUpOf,
} from "../src/task/remove-follow-up-of.command.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { TaskNotInProject } from "../src/task/task-not-in-project.rejection.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  checkout,
  cites,
  citing,
  footer,
  hero,
  homepage,
  indexed,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHero = { ...at, taskId: hero };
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
  Story.given(anasWebsite, websiteCreated, created(homepage), created(hero), created(footer)),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

const followUpsOf = (outline: typeof Outline.Type) =>
  outline.tasks.map(({ id, followUpOf }) => ({ id, followUpOf }));

describe("AddFollowUpOf", () => {
  it.effect("records that a task is a follow-up of another, with each reason", () =>
    story(
      ...threeTasks,
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: homepage, kind: "split" })),
      Story.then(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: hero, of: homepage, kind: "split", actor }),
      ),
      Story.when(
        new AddFollowUpOf({ ...cites, ...at, taskId: footer, of: homepage, kind: "side effect" }),
      ),
      Story.then(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: footer, of: homepage, kind: "side effect", actor }),
      ),
      Story.when(
        new AddFollowUpOf({ ...cites, ...at, taskId: footer, of: hero, kind: "replaces" }),
      ),
      Story.then(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: footer, of: hero, kind: "replaces", actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(followUpsOf(outline)).toEqual([
          { id: homepage, followUpOf: [] },
          { id: hero, followUpOf: [{ taskId: homepage, kind: "split" }] },
          {
            id: footer,
            followUpOf: [
              { taskId: homepage, kind: "side effect" },
              { taskId: hero, kind: "replaces" },
            ],
          },
        ]);
      }),
    ),
  );

  it.effect("changes the reason of one already there, and records nothing for the same one", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: hero, of: homepage, kind: "split", actor }),
      ),
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: homepage, kind: "split" })),
      Story.then(anasWebsite),
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: homepage, kind: "replaces" })),
      Story.then(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: hero, of: homepage, kind: "replaces", actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[1]?.followUpOf).toEqual([{ taskId: homepage, kind: "replaces" }]);
      }),
    ),
  );

  it.effect("accepts a completed task as what it follows up, as a late note", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...threeTasks,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: homepage, kind: "side effect" })),
      Story.then(
        anasWebsite,
        new FollowUpOfAdded({
          ...cites,
          taskId: hero,
          of: homepage,
          kind: "side effect",
          late: true,
          actor,
        }),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toMatchObject({
          link: { relation: "followed up by", taskId: hero },
          late: true,
        });
      }),
    ),
  );

  it.effect("rejects a task in another project and a task following itself", () =>
    story(
      ...threeTasks,
      Story.given(
        anasShop,
        new ProjectCreated({ ...cites, name: "Shop", actor }),
        created(checkout),
      ),
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: checkout, kind: "split" })),
      Story.rejected(new TaskNotInProject({ taskId: checkout, projectId: website })),
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: hero, kind: "split" })),
      Story.rejected(new RelatedToItself({ taskId: hero })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a completed task and another user's space", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: hero, actor }),
      ),
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: homepage, kind: "split" })),
      Story.rejected(new TaskIsCompleted({ taskId: hero })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(
        new AddFollowUpOf({ ...cites, ...at, taskId: footer, of: homepage, kind: "split" }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );

  it.effect("shows in both tasks' activity logs, each saying which way it points", () =>
    story(
      Story.given(anasTaskIndex, indexed(hero), indexed(homepage), indexed(footer)),
      ...threeTasks,
      Story.when(new AddFollowUpOf({ ...cites, ...onHero, of: homepage, kind: "split" })),
      Story.then(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: hero, of: homepage, kind: "split", actor }),
      ),
      Story.when(new RemoveFollowUpOf({ ...cites, ...onHero, of: homepage })),
      Story.then(
        anasWebsite,
        new FollowUpOfRemoved({ ...cites, taskId: hero, of: homepage, actor }),
      ),
      Story.query(TaskActivityLog, { taskId: hero }, (page) => {
        expect(page.entries.slice(1).map((entry) => entry.outcome)).toEqual([
          {
            _tag: "Applied",
            event: { _tag: "FollowUpOfAdded", taskId: hero, of: homepage, kind: "split" },
            link: { relation: "follow-up of", taskId: homepage },
          },
          {
            _tag: "Applied",
            event: { _tag: "FollowUpOfRemoved", taskId: hero, of: homepage },
            link: { relation: "follow-up of", taskId: homepage },
          },
        ]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.slice(1).map((entry) => entry.outcome)).toEqual([
          {
            _tag: "Applied",
            event: { _tag: "FollowUpOfAdded", taskId: hero, of: homepage, kind: "split" },
            link: { relation: "followed up by", taskId: hero },
          },
          {
            _tag: "Applied",
            event: { _tag: "FollowUpOfRemoved", taskId: hero, of: homepage },
            link: { relation: "followed up by", taskId: hero },
          },
        ]);
      }),
      Story.query(TaskActivityLog, { taskId: footer }, (page) => {
        expect(page.entries).toHaveLength(1);
      }),
    ),
  );
});

describe("RemoveFollowUpOf", () => {
  it.effect("removes one, leaving the others", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: footer, of: homepage, kind: "split", actor }),
        new FollowUpOfAdded({ ...cites, taskId: footer, of: hero, kind: "replaces", actor }),
      ),
      Story.when(new RemoveFollowUpOf({ ...cites, ...at, taskId: footer, of: homepage })),
      Story.then(
        anasWebsite,
        new FollowUpOfRemoved({ ...cites, taskId: footer, of: homepage, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[2]?.followUpOf).toEqual([{ taskId: hero, kind: "replaces" }]);
      }),
    ),
  );

  it.effect("rejects one the task doesn't have, listing the ones it has", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: footer, of: hero, kind: "replaces", actor }),
      ),
      Story.when(new RemoveFollowUpOf({ ...cites, ...at, taskId: footer, of: homepage })),
      Story.rejected(
        new NotFollowUpOf({
          taskId: footer,
          of: homepage,
          followUpOf: [{ taskId: hero, kind: "replaces" }],
        }),
      ),
    ),
  );

  it.effect("rejects a completed task and another user's space", () =>
    story(
      ...threeTasks,
      Story.given(
        anasWebsite,
        new FollowUpOfAdded({ ...cites, taskId: hero, of: homepage, kind: "split", actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: hero, actor }),
      ),
      Story.when(new RemoveFollowUpOf({ ...cites, ...onHero, of: homepage })),
      Story.rejected(new TaskIsCompleted({ taskId: hero })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new RemoveFollowUpOf({ ...cites, ...onHero, of: homepage })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});
