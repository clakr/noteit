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
import { NoteId } from "../src/note/note.id.ts";
import { FyiResolved } from "../src/note/resolve-fyi.command.ts";
import { PersonId } from "../src/people/person.id.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectId } from "../src/project/project.id.ts";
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
  ana,
  anaInClaudeCode,
  anasShop,
  anasWebsite,
  ben,
  benInClaudeCode,
  shop,
  storyOptions,
  website,
  websiteCreated,
  cites,
  citing,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const launch = TaskId.make("t-launch");
const homepage = TaskId.make("t-homepage");
const hero = TaskId.make("t-hero");
const heroCopy = TaskId.make("t-hero-copy");
const footer = TaskId.make("t-footer");
const design = TaskId.make("t-design");
const research = TaskId.make("t-research");
const analytics = TaskId.make("t-analytics");
const checkout = TaskId.make("t-checkout");
const carla = PersonId.make("pe-carla");
const elsewhere = ProjectId.make("p-elsewhere");
const june1 = FollowUpDate.make("2027-06-01");

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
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

const websiteEvents = [
  websiteCreated,
  created(launch),
  created(homepage, launch),
  created(hero, homepage),
  created(heroCopy, hero),
  created(footer, launch),
  created(design),
  created(research),
  created(analytics),
  new BlockerAdded({ ...cites, taskId: homepage, blockerId: design, actor }),
  new TaskCompleted({ ...cites, taskId: research, actor }),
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
    noteId: NoteId.make("n-link"),
    body: "Started",
    actor,
  }),
  new FyiAdded({
    ...cites,
    taskId: homepage,
    noteId: NoteId.make("n-open"),
    body: "Copy is final",
    to: [carla],
    actor,
  }),
  new FyiAdded({
    ...cites,
    taskId: homepage,
    noteId: NoteId.make("n-told"),
    body: "Moved to Friday",
    to: [carla],
    actor,
  }),
  new FyiResolved({ ...cites, taskId: homepage, noteId: NoteId.make("n-told"), actor }),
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
  new TaskCompleted({ ...cites, taskId: checkout, actor }),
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
});

describe("TaskContext", () => {
  it.effect("gathers a task, its tree, relations, notes, open FYIs and activity in one read", () =>
    story(
      ...givenWebsiteAndShop,
      Story.query(TaskContext, onHomepage, (context) => {
        expect(context.project).toEqual({ projectId: website, name: "Website" });
        expect(context.task).toEqual({
          taskId: homepage,
          title: homepage,
          description: "",
          status: "in progress",
          priority: "untriaged",
          sectionId: null,
          parentId: launch,
          requestedBy: [carla],
          blocked: true,
          completion: null,
        });
        expect(context.ancestors).toEqual([summary(launch, "open")]);
        expect(context.subtree).toEqual([
          summary(hero, "open", homepage),
          summary(heroCopy, "open", hero),
        ]);
        expect(context.relations).toEqual({
          blockedBy: [{ taskId: design, title: design, status: "open" }],
          blocks: [{ taskId: analytics, title: analytics, status: "open" }],
          followUpOf: [{ taskId: research, title: research, status: "completed", kind: "split" }],
          followedUpBy: [
            { taskId: analytics, title: analytics, status: "open", kind: "side effect" },
          ],
          relatesTo: [{ projectId: shop, taskId: checkout, title: checkout, status: "completed" }],
          waitingOn: [{ on: { _tag: "Person", personId: carla }, followUpOn: "2027-06-01" }],
        });
        expect(context.notes.map((n) => n.noteId)).toEqual(["n-link", "n-open", "n-told"]);
        expect(context.openFyis.map((n) => n.noteId)).toEqual(["n-open"]);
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
      Story.query(TaskContext, onHomepage, (context) => {
        expect(context.activity.entries).toHaveLength(DefaultActivityPageSize);
        expect(context.activity.cursor).toBe(String(DefaultActivityPageSize));
      }),
      Story.query(
        TaskActivityLog,
        onHomepage,
        [{ outcome: { _tag: "Applied", event: { _tag: "TaskRetitled", title: "Homepage 50" } } }],
        { after: String(DefaultActivityPageSize) },
      ),
    ),
  );

  it.effect("has no ancestors for a top-level task and no subtree for a leaf", () =>
    story(
      ...givenWebsiteAndShop,
      Story.query(TaskContext, { ...at, taskId: launch }, (context) => {
        expect(context.ancestors).toEqual([]);
        expect(context.subtree.map((t) => t.taskId)).toEqual([homepage, hero, heroCopy, footer]);
        expect(context.task.blocked).toBe(false);
      }),
      Story.query(TaskContext, { ...at, taskId: heroCopy }, (context) => {
        expect(context.ancestors.map((t) => t.taskId)).toEqual([launch, homepage, hero]);
        expect(context.subtree).toEqual([]);
      }),
    ),
  );

  it.effect("refuses a missing task or project, and another user's space", () =>
    story(
      ...givenWebsiteAndShop,
      Story.query(TaskContext, { ...at, taskId: TaskId.make("t-nope") }),
      Story.rejected(new NoSuchTask({ taskId: TaskId.make("t-nope") })),
      Story.query(TaskContext, { ...onHomepage, projectId: shop }),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
      Story.query(TaskContext, { ...onHomepage, projectId: elsewhere }),
      Story.rejected(new NoSuchProject({ projectId: elsewhere })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(TaskContext, onHomepage),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});
