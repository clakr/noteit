import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import {
  DefaultActivityPageSize,
  TaskActivityLog,
} from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { FyiAdded } from "../src/note/add-fyi.command.ts";
import { NoteAdded } from "../src/note/add-note.command.ts";
import { FyiResolved } from "../src/note/resolve-fyi.command.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { SectionCreated } from "../src/project/create-section.command.ts";
import type { SectionId } from "../src/project/section.id.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { FollowUpOfAdded } from "../src/task/add-follow-up-of.command.ts";
import { RelatesToAdded } from "../src/task/add-relates-to.command.ts";
import { WaitingOnAdded } from "../src/task/add-waiting-on.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { FollowUpDate } from "../src/task/follow-up-date.ts";
import { TaskRetitled } from "../src/task/edit-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { RequestedBySet } from "../src/task/set-requested-by.command.ts";
import { TaskStarted } from "../src/task/start-task.command.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  anaInClaudeCode,
  analytics,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  benInClaudeCode,
  carla,
  checkout,
  cites,
  citing,
  designTask,
  footer,
  hero,
  heroCopy,
  homepage,
  indexed,
  launchSection,
  launchTask,
  linkNote,
  missingTask,
  openNote,
  research,
  shop,
  storyOptions,
  toldNote,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const june1 = FollowUpDate.make("2027-06-01");

const actor = anaInClaudeCode;

const created = (
  taskId: TaskId,
  parentId: TaskId | null = null,
  sectionId: SectionId | null = null,
) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: taskId,
    description: "",
    sectionId,
    parentId,
    actor,
  });

const websiteEvents = [
  websiteCreated,
  created(launchTask),
  created(homepage, launchTask),
  created(hero, homepage),
  created(heroCopy, hero),
  created(footer, launchTask),
  created(designTask),
  created(research),
  created(analytics),
  new BlockerAdded({ ...cites, taskId: homepage, blockerId: designTask, actor }),
  new TaskCompleted({ resolution: "done", ...cites, taskId: research, actor }),
  new FollowUpOfAdded({ ...cites, taskId: homepage, of: research, kind: "split", actor }),
  new BlockerAdded({ ...cites, taskId: analytics, blockerId: homepage, actor }),
  new FollowUpOfAdded({ ...cites, taskId: analytics, of: homepage, kind: "side effect", actor }),
  new RelatesToAdded({
    ...cites,
    taskId: homepage,
    related: { projectId: shop, taskId: checkout },
    actor,
  }),
  new RequestedBySet({ ...cites, taskId: homepage, requestedBy: [carla], actor }),
  new WaitingOnAdded({
    ...cites,
    taskId: homepage,
    on: { _tag: "Person", personId: carla },
    followUpOn: june1,
    actor,
  }),
  new NoteAdded({
    ...cites,
    taskId: homepage,
    noteId: linkNote,
    body: "Started",
    actor,
  }),
  new FyiAdded({
    ...cites,
    taskId: homepage,
    noteId: openNote,
    body: "Copy is final",
    to: [carla],
    actor,
  }),
  new FyiAdded({
    ...cites,
    taskId: homepage,
    noteId: toldNote,
    body: "Moved to Friday",
    to: [carla],
    actor,
  }),
  new FyiResolved({ ...cites, taskId: homepage, noteId: toldNote, actor }),
  new TaskStarted({ ...cites, taskId: homepage, actor }),
];

const shopEvents = [
  new ProjectCreated({ ...cites, name: "Shop", actor }),
  created(checkout),
  new RelatesToAdded({
    ...cites,
    taskId: checkout,
    related: { projectId: website, taskId: homepage },
    actor,
  }),
  new TaskCompleted({ resolution: "done", ...cites, taskId: checkout, actor }),
];

const givenWebsiteAndShop = [
  Story.given(anasWebsite, ...websiteEvents),
  Story.given(anasShop, ...shopEvents),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

const summary = (taskId: TaskId, status: string, parentId: TaskId | null = null) => ({
  taskId,
  title: taskId,
  status,
  priority: "untriaged",
  sectionId: null,
  parentId,
  labels: [],
});

describe("TaskContext", () => {
  it.effect("gathers a task, its tree, relations, notes, open FYIs and activity in one read", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...givenWebsiteAndShop,
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.project).toEqual({ projectId: website, name: "Website" });
        expect(context.task).toEqual({
          taskId: homepage,
          title: homepage,
          description: "",
          status: "in progress",
          priority: "untriaged",
          sectionId: null,
          parentId: launchTask,
          labels: [],
          requestedBy: [carla],
          toAsk: [],
          blocked: true,
          completion: null,
        });
        expect(context.ancestors).toEqual([summary(launchTask, "open")]);
        expect(context.subtree).toEqual([
          summary(hero, "open", homepage),
          summary(heroCopy, "open", hero),
        ]);
        expect(context.relations).toEqual({
          blockedBy: [{ taskId: designTask, title: designTask, status: "open" }],
          blocks: [{ taskId: analytics, title: analytics, status: "open" }],
          followUpOf: [{ taskId: research, title: research, status: "completed", kind: "split" }],
          followedUpBy: [
            { taskId: analytics, title: analytics, status: "open", kind: "side effect" },
          ],
          relatesTo: [{ projectId: shop, taskId: checkout, title: checkout, status: "completed" }],
          waitingOn: [{ on: { _tag: "Person", personId: carla }, followUpOn: "2027-06-01" }],
        });
        expect(context.notes.map((n) => n.noteId)).toEqual([linkNote, openNote, toldNote]);
        expect(context.openFyis.map((n) => n.noteId)).toEqual([openNote]);
        expect(context.activity.entries[0]?.outcome).toMatchObject({
          _tag: "Applied",
          event: { _tag: "TaskCreated", taskId: homepage },
        });
        expect(context.activity.entries.at(-1)?.outcome).toMatchObject({
          _tag: "Applied",
          event: { _tag: "TaskStarted", taskId: homepage },
        });
        expect(context.activity.cursor).toBeNull();
      }),
    ),
  );

  it.effect("gives the activity log's first page, with a cursor TaskActivityLog continues", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      Story.given(
        anasWebsite,
        websiteCreated,
        created(homepage),
        ...Array.from(
          { length: DefaultActivityPageSize },
          (_, i) =>
            new TaskRetitled({ ...cites, taskId: homepage, title: `Homepage ${i + 1}`, actor }),
        ),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.activity.entries).toHaveLength(DefaultActivityPageSize);
        expect(context.activity.cursor).toBe(String(DefaultActivityPageSize));
      }),
      Story.query(
        TaskActivityLog,
        { taskId: homepage },
        [{ outcome: { _tag: "Applied", event: { _tag: "TaskRetitled", title: "Homepage 50" } } }],
        { after: String(DefaultActivityPageSize) },
      ),
    ),
  );

  it.effect("has no ancestors for a top-level task and no subtree for a leaf", () =>
    story(
      Story.given(anasTaskIndex, indexed(launchTask), indexed(heroCopy)),
      ...givenWebsiteAndShop,
      Story.query(TaskContext, { taskId: launchTask }, (context) => {
        expect(context.ancestors).toEqual([]);
        expect(context.subtree.map((t) => t.taskId)).toEqual([homepage, hero, heroCopy, footer]);
        expect(context.task.blocked).toBe(false);
      }),
      Story.query(TaskContext, { taskId: heroCopy }, (context) => {
        expect(context.ancestors.map((t) => t.taskId)).toEqual([launchTask, homepage, hero]);
        expect(context.subtree).toEqual([]);
      }),
    ),
  );

  it.effect(
    "lists the other subtasks of the task's parent in creation order, without subtrees",
    () =>
      story(
        Story.given(anasTaskIndex, indexed(homepage)),
        Story.given(
          anasWebsite,
          websiteCreated,
          created(launchTask),
          created(footer, launchTask),
          created(homepage, launchTask),
          created(hero, homepage),
          created(heroCopy, footer),
          created(designTask, launchTask),
          new TaskCompleted({ resolution: "done", ...cites, taskId: designTask, actor }),
          created(research),
        ),
        Story.provide(CurrentActor, actor),
        citing,
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.siblings).toEqual([
            summary(footer, "open", launchTask),
            summary(designTask, "completed", launchTask),
          ]);
        }),
      ),
  );

  it.effect("has no siblings for a top-level task, even with others in its section", () =>
    story(
      Story.given(anasTaskIndex, indexed(launchTask)),
      Story.given(
        anasWebsite,
        websiteCreated,
        new SectionCreated({ ...cites, sectionId: launchSection, name: "Launch", actor }),
        created(launchTask, null, launchSection),
        created(designTask, null, launchSection),
        created(homepage, launchTask),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(TaskContext, { taskId: launchTask }, (context) => {
        expect(context.siblings).toEqual([]);
      }),
    ),
  );

  it.effect("refuses a missing task, and another user's task", () =>
    story(
      ...givenWebsiteAndShop,
      Story.query(TaskContext, { taskId: missingTask }),
      Story.rejected(new NoSuchTask({ taskId: missingTask })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(TaskContext, { taskId: homepage }),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
    ),
  );
});
