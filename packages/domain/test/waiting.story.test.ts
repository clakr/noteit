import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { HarnessSession } from "../src/activity/harness-session.context.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { NoSuchPerson } from "../src/people/no-such-person.rejection.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { AddWaitingOn, WaitingOnAdded } from "../src/task/add-waiting-on.command.ts";
import {
  ClearWaitingOn,
  NotWaitingOn,
  WaitingOnCleared,
} from "../src/task/clear-waiting-on.command.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { FollowUpDate } from "../src/task/follow-up-date.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ReopenTask, TaskReopened } from "../src/task/reopen-task.command.ts";
import { RequestedBySet, SetRequestedBy } from "../src/task/set-requested-by.command.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { TaskId } from "../src/task/task.id.ts";
import { WaitingByPerson } from "../src/task/waiting-by-person.query.ts";
import {
  ana,
  anaInClaudeCode,
  anaInOpenCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  carla,
  checkout,
  cites,
  citing,
  dan,
  eve,
  footer,
  hero,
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
const onHomepage = { ...at, taskId: homepage };
const actor = anaInClaudeCode;
const anasPeople = PeopleDirectory.ref(ana);
const bensPeople = PeopleDirectory.ref(ben);

const june1 = FollowUpDate.make("2027-06-01");
const june8 = FollowUpDate.make("2027-06-08");

const onCarla = { _tag: "Person", personId: carla } as const;
const onDan = { _tag: "Person", personId: dan } as const;
const onEve = { _tag: "Person", personId: eve } as const;
const onLegal = { _tag: "Text", text: "Legal sign-off" } as const;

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

const peopleCreated = [
  new PersonCreated({ ...cites, personId: carla, name: "Carla Diaz", actor }),
  new PersonCreated({ ...cites, personId: dan, name: "Dan Ito", actor }),
] as const;

const homepageWithPeople = [
  Story.given(anasPeople, ...peopleCreated),
  Story.given(anasWebsite, websiteCreated, created(homepage)),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(KnownPeople, [carla, dan]),
] as const;

describe("SetRequestedBy", () => {
  it.effect("records the people a task is for", () =>
    story(
      ...homepageWithPeople,
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [carla, dan] })),
      Story.then(
        anasWebsite,
        new RequestedBySet({ ...cites, taskId: homepage, requestedBy: [carla, dan], actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.requestedBy).toEqual([carla, dan]);
      }),
    ),
  );

  it.effect("replaces the list, records each person once, and clears it with an empty one", () =>
    story(
      ...homepageWithPeople,
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [carla, carla] })),
      Story.then(
        anasWebsite,
        new RequestedBySet({ ...cites, taskId: homepage, requestedBy: [carla], actor }),
      ),
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [carla] })),
      Story.then(anasWebsite),
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [] })),
      Story.then(
        anasWebsite,
        new RequestedBySet({ ...cites, taskId: homepage, requestedBy: [], actor }),
      ),
    ),
  );

  it.effect("rejects a person who isn't in the user's own directory", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        bensPeople,
        new PersonCreated({ ...cites, personId: eve, name: "Eve", actor: benInClaudeCode }),
      ),
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [carla, eve] })),
      Story.rejected(new NoSuchPerson({ personId: eve })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a completed task, a missing task and another user's space", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [carla] })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new SetRequestedBy({ ...cites, ...at, taskId: footer, requestedBy: [carla] })),
      Story.rejected(new NoSuchTask({ taskId: footer })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [] })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("AddWaitingOn", () => {
  it.effect("marks a task waiting on a person, with a follow-up date", () =>
    story(
      ...homepageWithPeople,
      Story.when(
        new AddWaitingOn({
          ...cites,
          ...onHomepage,
          on: onCarla,
          followUpOn: june1,
          reason: "Asked for copy",
        }),
      ),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({
          ...cites,
          taskId: homepage,
          on: onCarla,
          followUpOn: june1,
          actor,
          reason: "Asked for copy",
        }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.waitingOn).toEqual([{ on: onCarla, followUpOn: june1 }]);
      }),
    ),
  );

  it.effect("marks a task waiting on something described in text, with no follow-up date", () =>
    story(
      ...homepageWithPeople,
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onLegal })),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onLegal, followUpOn: null, actor }),
      ),
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.waitingOn).toEqual([
          { on: onLegal, followUpOn: null },
          { on: onCarla, followUpOn: null },
        ]);
      }),
    ),
  );

  it.effect(
    "changes the follow-up date of a wait already there, and records nothing for the same one",
    () =>
      story(
        ...homepageWithPeople,
        Story.given(
          anasWebsite,
          new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: june1, actor }),
        ),
        Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onCarla, followUpOn: june1 })),
        Story.then(anasWebsite),
        Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onCarla, followUpOn: june8 })),
        Story.then(
          anasWebsite,
          new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: june8, actor }),
        ),
        Story.query(ProjectOutline, { projectId: website }, (outline) => {
          expect(outline.tasks[0]?.waitingOn).toEqual([{ on: onCarla, followUpOn: june8 }]);
        }),
      ),
  );

  it.effect("rejects a person who isn't in the user's own directory", () =>
    story(
      ...homepageWithPeople,
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onEve })),
      Story.rejected(new NoSuchPerson({ personId: eve })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a completed task, a missing project and another user's space", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onLegal })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, projectId: shop, on: onLegal })),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onLegal })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );

  it.effect("keeps a waiting subtask under its parent", () =>
    story(
      ...homepageWithPeople,
      Story.given(anasWebsite, created(hero, homepage)),
      Story.when(
        new AddWaitingOn({ ...cites, ...at, taskId: hero, on: onCarla, followUpOn: june1 }),
      ),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: hero, on: onCarla, followUpOn: june1, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks.map(({ id, parentId }) => ({ id, parentId }))).toEqual([
          { id: homepage, parentId: null },
          { id: hero, parentId: homepage },
        ]);
      }),
      Story.query(WaitingByPerson, {}, (result) => {
        expect(result.people[0]?.tasks).toEqual([
          {
            projectId: website,
            taskId: hero,
            title: hero,
            status: "open",
            parentId: homepage,
            followUpOn: june1,
          },
        ]);
      }),
    ),
  );

  it.effect("shows in the task's activity log", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageWithPeople,
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onCarla, followUpOn: june1 })),
      Story.then(
        anasWebsite,
        new WaitingOnAdded({
          ...cites,
          taskId: homepage,
          on: onCarla,
          followUpOn: june1,
          actor: anaInOpenCode,
        }),
      ),
      Story.when(new SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [dan] })),
      Story.then(
        anasWebsite,
        new RequestedBySet({
          ...cites,
          taskId: homepage,
          requestedBy: [dan],
          actor: anaInOpenCode,
        }),
      ),
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onCarla, actor: anaInOpenCode }),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.map((entry) => entry.outcome)).toEqual([
          { _tag: "Applied", event: expect.objectContaining({ _tag: "TaskCreated" }) },
          {
            _tag: "Applied",
            event: { _tag: "WaitingOnAdded", taskId: homepage, on: onCarla, followUpOn: june1 },
          },
          {
            _tag: "Applied",
            event: { _tag: "RequestedBySet", taskId: homepage, requestedBy: [dan] },
          },
          {
            _tag: "Applied",
            event: { _tag: "WaitingOnCleared", taskId: homepage, on: onCarla },
          },
        ]);
      }),
    ),
  );
});

describe("ClearWaitingOn", () => {
  it.effect("clears a wait on a person or on text, leaving the others", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: june1, actor }),
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onLegal, followUpOn: null, actor }),
      ),
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onLegal })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onLegal, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.waitingOn).toEqual([{ on: onCarla, followUpOn: june1 }]);
      }),
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onCarla, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.waitingOn).toEqual([]);
      }),
    ),
  );

  it.effect("rejects a wait the task doesn't have, listing the ones it has", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: june1, actor }),
      ),
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onDan })),
      Story.rejected(
        new NotWaitingOn({
          taskId: homepage,
          on: onDan,
          waitingOn: [{ on: onCarla, followUpOn: june1 }],
        }),
      ),
      Story.when(
        new ClearWaitingOn({ ...cites, ...onHomepage, on: { _tag: "Text", text: "Legal" } }),
      ),
      Story.rejected(
        new NotWaitingOn({
          taskId: homepage,
          on: { _tag: "Text", text: "Legal" },
          waitingOn: [{ on: onCarla, followUpOn: june1 }],
        }),
      ),
    ),
  );

  it.effect("clears a wait left on a completed task, flagged late in the activity log", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onCarla, late: true, actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.waitingOn).toEqual([]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toEqual({
          _tag: "Applied",
          event: { _tag: "WaitingOnCleared", taskId: homepage, on: onCarla, late: true },
          late: true,
        });
      }),
    ),
  );

  it.effect("rejects a wait a completed task doesn't have", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
        new TaskCompleted({ resolution: "done", ...cites, taskId: homepage, actor }),
      ),
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onDan })),
      Story.rejected(
        new NotWaitingOn({
          taskId: homepage,
          on: onDan,
          waitingOn: [{ on: onCarla, followUpOn: null }],
        }),
      ),
    ),
  );

  it.effect("rejects another user's space", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
      ),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new ClearWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("CompleteTask on a waiting task", () => {
  const session = { harness: "<harness>", sessionId: "<harness session id>" };
  const byCompletion = { ...cites, actor: anaInOpenCode, session };
  const completingAs = [
    Story.provide(CurrentActor, anaInOpenCode),
    Story.provide(HarnessSession, session),
    citing,
  ] as const;
  const waitingOnCarlaAndLegal = Story.given(
    anasWebsite,
    new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: june1, actor }),
    new WaitingOnAdded({ ...cites, taskId: homepage, on: onLegal, followUpOn: null, actor }),
  );

  it.effect(
    "clears each wait, in order and with the completion's attribution, before completing",
    () =>
      story(
        ...homepageWithPeople,
        waitingOnCarlaAndLegal,
        ...completingAs,
        Story.when(new CompleteTask({ ...cites, ...onHomepage })),
        Story.then(
          anasWebsite,
          new WaitingOnCleared({ ...byCompletion, taskId: homepage, on: onCarla }),
          new WaitingOnCleared({ ...byCompletion, taskId: homepage, on: onLegal }),
          new TaskCompleted({
            resolution: "done",
            ...byCompletion,
            taskId: homepage,
            completedAt: storyStart,
          }),
        ),
        Story.query(ProjectOutline, { projectId: website }, (outline) => {
          expect(outline.tasks[0]?.waitingOn).toEqual([]);
        }),
      ),
  );

  it.effect("leaves the waits cleared after the task is reopened", () =>
    story(
      ...homepageWithPeople,
      waitingOnCarlaAndLegal,
      Story.when(new CompleteTask({ ...cites, ...onHomepage })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onCarla, actor }),
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onLegal, actor }),
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: homepage,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.when(new ReopenTask({ ...cites, ...onHomepage, reason: "Client wants changes" })),
      Story.then(
        anasWebsite,
        new TaskReopened({ ...cites, taskId: homepage, reason: "Client wants changes", actor }),
      ),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks[0]?.waitingOn).toEqual([]);
      }),
    ),
  );

  it.effect("records only the completion for a task with no waits", () =>
    story(
      ...homepageWithPeople,
      ...completingAs,
      Story.when(new CompleteTask({ ...cites, ...onHomepage })),
      Story.then(
        anasWebsite,
        new TaskCompleted({
          resolution: "done",
          ...byCompletion,
          taskId: homepage,
          completedAt: storyStart,
        }),
      ),
    ),
  );

  it.effect("clears the waits on a forced completion too", () => {
    const forced = { ...byCompletion, reason: "Hero dropped" };
    return story(
      ...homepageWithPeople,
      Story.given(anasWebsite, created(hero, homepage)),
      waitingOnCarlaAndLegal,
      ...completingAs,
      Story.when(
        new CompleteTask({ ...cites, ...onHomepage, force: true, reason: "Hero dropped" }),
      ),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...forced, taskId: homepage, on: onCarla }),
        new WaitingOnCleared({ ...forced, taskId: homepage, on: onLegal }),
        new TaskCompleted({
          resolution: "done",
          ...forced,
          taskId: homepage,
          completedAt: storyStart,
          overrodeOpenSubtasks: [hero],
        }),
      ),
    );
  });
});

describe("WaitingByPerson", () => {
  const twoProjectsWaiting = [
    ...homepageWithPeople,
    Story.given(anasWebsite, created(footer), created(hero, homepage)),
    Story.given(
      anasShop,
      new ProjectCreated({ ...cites, name: "Shop", actor }),
      created(checkout),
      new WaitingOnAdded({ ...cites, taskId: checkout, on: onCarla, followUpOn: june1, actor }),
    ),
    Story.given(
      anasWebsite,
      new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
      new WaitingOnAdded({ ...cites, taskId: footer, on: onCarla, followUpOn: june8, actor }),
      new WaitingOnAdded({ ...cites, taskId: footer, on: onDan, followUpOn: june1, actor }),
      new WaitingOnAdded({ ...cites, taskId: hero, on: onLegal, followUpOn: june1, actor }),
    ),
  ] as const;

  const waiting = (
    projectId: typeof website,
    taskId: TaskId,
    followUpOn: FollowUpDate | null,
    parentId: TaskId | null = null,
  ) => ({ projectId, taskId, title: taskId, status: "open", parentId, followUpOn });

  it.effect("lists each person's waiting tasks across projects, soonest follow-up first", () =>
    story(
      ...twoProjectsWaiting,
      Story.query(WaitingByPerson, {}, (result) => {
        expect(result).toEqual({
          people: [
            {
              personId: carla,
              name: "Carla Diaz",
              tasks: [
                waiting(shop, checkout, june1),
                waiting(website, footer, june8),
                waiting(website, homepage, null),
              ],
              toAsk: [],
            },
            { personId: dan, name: "Dan Ito", tasks: [waiting(website, footer, june1)], toAsk: [] },
          ],
        });
      }),
    ),
  );

  it.effect("narrows to one person", () =>
    story(
      ...twoProjectsWaiting,
      Story.query(WaitingByPerson, { personId: dan }, (result) => {
        expect(result).toEqual({
          people: [
            { personId: dan, name: "Dan Ito", tasks: [waiting(website, footer, june1)], toAsk: [] },
          ],
        });
      }),
    ),
  );

  it.effect("drops a task once its wait clears or it is completed", () =>
    story(
      ...twoProjectsWaiting,
      Story.when(new ClearWaitingOn({ ...cites, ...at, taskId: footer, on: onDan })),
      Story.then(anasWebsite, new WaitingOnCleared({ ...cites, taskId: footer, on: onDan, actor })),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: hero })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: hero, on: onLegal, actor }),
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: hero,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.when(new CompleteTask({ ...cites, ...at, taskId: homepage })),
      Story.then(
        anasWebsite,
        new WaitingOnCleared({ ...cites, taskId: homepage, on: onCarla, actor }),
        new TaskCompleted({
          resolution: "done",
          ...cites,
          taskId: homepage,
          completedAt: storyStart,
          actor,
        }),
      ),
      Story.query(WaitingByPerson, {}, (result) => {
        expect(result).toEqual({
          people: [
            {
              personId: carla,
              name: "Carla Diaz",
              tasks: [waiting(shop, checkout, june1), waiting(website, footer, june8)],
              toAsk: [],
            },
          ],
        });
      }),
      Story.query(WaitingByPerson, { personId: dan }, (result) => {
        expect(result).toEqual({
          people: [{ personId: dan, name: "Dan Ito", tasks: [], toAsk: [] }],
        });
      }),
    ),
  );

  it.effect(
    "rejects a person who isn't in the user's own directory, and shows none of another user's",
    () =>
      story(
        ...twoProjectsWaiting,
        Story.given(
          bensPeople,
          new PersonCreated({ ...cites, personId: eve, name: "Eve", actor: benInClaudeCode }),
        ),
        Story.query(WaitingByPerson, { personId: eve }),
        Story.rejected(new NoSuchPerson({ personId: eve })),
        Story.provide(CurrentActor, benInClaudeCode),
        citing,
        Story.query(WaitingByPerson, {}, (result) => {
          expect(result).toEqual({ people: [] });
        }),
      ),
  );
});
