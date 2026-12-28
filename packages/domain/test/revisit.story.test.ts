import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Context from "effect/Context";
import * as Schema from "effect/Schema";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { Project, ProjectState } from "../src/project/project.aggregate.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { FollowUpDate } from "../src/task/follow-up-date.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ReopenTask, TaskNotCompleted, TaskReopened } from "../src/task/reopen-task.command.ts";
import { RevisitsDue } from "../src/task/revisits-due.query.ts";
import { SetRevisit, TaskRevisitSet } from "../src/task/set-revisit.command.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  cart,
  checkout,
  cites,
  citing,
  footer,
  hero,
  homepage,
  indexed,
  relayedSource,
  relayedSourceKind,
  shop,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const actor = anaInClaudeCode;

const june1 = FollowUpDate.make("2027-06-01");
const june8 = FollowUpDate.make("2027-06-08");
const june15 = FollowUpDate.make("2027-06-15");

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

const homepageTask = [
  Story.given(anasWebsite, websiteCreated, created(homepage)),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

const completedAt = (taskId: TaskId, fields: { outcome?: string; revisitOn?: FollowUpDate } = {}) =>
  new TaskCompleted({
    resolution: "done",
    ...cites,
    taskId,
    completedAt: storyStart,
    ...fields,
    actor,
  });

const revisitSet = (taskId: TaskId, revisitOn: FollowUpDate | null) =>
  new TaskRevisitSet({ ...cites, taskId, revisitOn, late: true, actor });

describe("CompleteTask with revisitOn", () => {
  it.effect("keeps the revisit date with the completion, in TaskContext and ProjectOutline", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.when(
        new CompleteTask({ ...cites, ...onHomepage, outcome: "Shipped", revisitOn: june1 }),
      ),
      Story.then(anasWebsite, completedAt(homepage, { outcome: "Shipped", revisitOn: june1 })),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion).toEqual({
          at: storyStart,
          outcome: "Shipped",
          revisitOn: june1,
          resolution: "done",
        });
      }),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.revisitOn).toBe(june1);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } } },
        {
          outcome: {
            _tag: "Applied",
            event: { _tag: "TaskCompleted", outcome: "Shipped", revisitOn: june1 },
          },
        },
      ]),
    ),
  );

  it.effect("has a null revisitOn when completed without one", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.when(new CompleteTask({ ...cites, ...onHomepage })),
      Story.then(anasWebsite, completedAt(homepage)),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion?.revisitOn).toBeNull();
      }),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.revisitOn).toBeNull();
      }),
    ),
  );

  it.effect("is cleared by reopening, and the log keeps it", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.given(anasWebsite, completedAt(homepage, { revisitOn: june1 })),
      Story.when(new ReopenTask({ ...cites, ...onHomepage })),
      Story.then(anasWebsite, new TaskReopened({ ...cites, taskId: homepage, actor })),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion).toBeNull();
      }),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.revisitOn).toBeNull();
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } } },
        { outcome: { _tag: "Applied", event: { _tag: "TaskCompleted", revisitOn: june1 } } },
        { outcome: { _tag: "Applied", event: { _tag: "TaskReopened" } } },
      ]),
    ),
  );
});

describe("SetRevisit", () => {
  it.effect("sets a revisit date on a completed task, as a late note", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.given(anasWebsite, completedAt(homepage, { outcome: "Shipped" })),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 })),
      Story.then(anasWebsite, revisitSet(homepage, june1)),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion).toEqual({
          at: storyStart,
          outcome: "Shipped",
          revisitOn: june1,
          resolution: "done",
        });
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toEqual({
          _tag: "Applied",
          event: { _tag: "TaskRevisitSet", taskId: homepage, revisitOn: june1, late: true },
          late: true,
        });
      }),
    ),
  );

  it.effect("changes or clears the date, and records nothing for the date it has", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.given(anasWebsite, completedAt(homepage, { revisitOn: june1 })),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 })),
      Story.then(anasWebsite),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june8 })),
      Story.then(anasWebsite, revisitSet(homepage, june8)),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: null })),
      Story.then(anasWebsite, revisitSet(homepage, null)),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: null })),
      Story.then(anasWebsite),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion?.revisitOn).toBeNull();
      }),
    ),
  );

  it.effect("checks the citation even when the date wouldn't change", () =>
    story(
      ...homepageTask,
      Story.given(anasWebsite, completedAt(homepage, { revisitOn: june1 })),
      Story.provide(CitedSource, null),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 })),
      Story.rejected(new NoSuchSource({ sourceId: relayedSource })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a task that isn't completed, a missing task and another user's space", () =>
    story(
      ...homepageTask,
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 })),
      Story.rejected(new TaskNotCompleted({ taskId: homepage, status: "open" })),
      Story.when(new SetRevisit({ ...cites, ...at, taskId: footer, revisitOn: june1 })),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("sets a date on a task completed before completions were kept", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageTask,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 })),
      Story.then(anasWebsite, revisitSet(homepage, june1)),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.completion).toEqual({
          at: null,
          outcome: null,
          revisitOn: june1,
          resolution: "done",
        });
      }),
    ),
  );
});

describe("RevisitsDue", () => {
  const revisits = [
    Story.given(
      anasWebsite,
      websiteCreated,
      created(homepage),
      created(hero, homepage),
      created(footer),
      completedAt(homepage, { outcome: "Shipped", revisitOn: june8 }),
      completedAt(hero, { revisitOn: june1 }),
      completedAt(footer),
    ),
    Story.given(
      anasShop,
      new ProjectCreated({ ...cites, name: "Shop", actor }),
      created(checkout),
      created(cart),
      completedAt(checkout, { revisitOn: june15 }),
      completedAt(cart, { revisitOn: june1 }),
    ),
    Story.provide(CurrentActor, actor),
    citing,
  ] as const;

  const due = (
    projectId: typeof website,
    taskId: TaskId,
    revisitOn: FollowUpDate,
    outcome: string | null = null,
    parentId: TaskId | null = null,
  ) => ({ projectId, taskId, title: taskId, parentId, revisitOn, outcome, resolution: "done" });

  it.effect("lists completed tasks across projects due on or before the day, earliest first", () =>
    story(
      ...revisits,
      Story.query(RevisitsDue, { on: june8 }, (result) => {
        expect(result).toEqual({
          tasks: [
            due(website, hero, june1, null, homepage),
            due(shop, cart, june1),
            due(website, homepage, june8, "Shipped"),
          ],
        });
      }),
      Story.query(RevisitsDue, { on: FollowUpDate.make("2027-05-31") }, (result) => {
        expect(result).toEqual({ tasks: [] });
      }),
    ),
  );

  it.effect("drops a task once it is reopened or its date is cleared", () =>
    story(
      ...revisits,
      Story.when(new SetRevisit({ ...cites, ...at, taskId: homepage, revisitOn: null })),
      Story.then(anasWebsite, revisitSet(homepage, null)),
      Story.when(new ReopenTask({ ...cites, ...at, taskId: hero })),
      Story.then(
        anasWebsite,
        new TaskReopened({ ...cites, taskId: hero, actor }),
        new TaskReopened({ ...cites, taskId: homepage, viaSubtaskId: hero, actor }),
      ),
      Story.query(RevisitsDue, { on: june15 }, (result) => {
        expect(result).toEqual({
          tasks: [due(shop, cart, june1), due(shop, checkout, june15)],
        });
      }),
    ),
  );

  it.effect("shows none of another user's revisits", () =>
    story(
      ...revisits,
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(RevisitsDue, { on: june15 }, { tasks: [] }),
      Story.query(RevisitsDue, { on: june15 }, (result) => {
        expect(result).toEqual({ tasks: [] });
      }),
    ),
  );
});

describe("a stored completion", () => {
  const storedState = (completion: unknown) => ({
    _tag: "Active",
    name: "Website",
    sections: [],
    tasks: [
      {
        taskId: homepage,
        title: "Homepage",
        description: "",
        status: "completed",
        level: "untriaged",
        sectionId: null,
        parentId: null,
        requestedBy: [],
        waitingOn: [],
        blockedBy: [],
        followUpOf: [],
        relatesTo: [],
        notes: [],
        ...(completion === undefined ? {} : { completion }),
      },
    ],
  });
  const decode = Schema.decodeUnknownSync(Schema.toCodecJson(ProjectState));
  const completionIn = (state: ProjectState) =>
    state._tag === "Active" ? state.tasks[0]?.completion : undefined;

  it("decodes without revisitOn, as null", () => {
    const state = decode(storedState({ at: "2027-06-01T10:00:00.000Z", outcome: "Shipped" }));
    expect(completionIn(state)?.revisitOn).toBeNull();
  });

  it("takes a revisit date on a task whose stored completion is null", () => {
    const prediction = Project.predict(
      decode(storedState(null)),
      new SetRevisit({ ...cites, ...onHomepage, revisitOn: june1 }),
      {
        now: storyStart,
        context: Context.make(CurrentActor, actor).pipe(
          Context.add(CitedSource, { sourceId: relayedSource, kind: relayedSourceKind }),
        ),
      },
    );
    expect(prediction._tag === "Accepted" ? completionIn(prediction.state) : prediction).toEqual({
      at: null,
      outcome: null,
      revisitOn: june1,
      resolution: "done",
    });
  });
});
