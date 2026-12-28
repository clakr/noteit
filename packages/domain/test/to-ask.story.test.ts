import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Schema from "effect/Schema";
import { Noteit } from "../src/noteit.model.ts";
import { Task } from "../src/project/project.aggregate.ts";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { NoSuchPerson } from "../src/people/no-such-person.rejection.ts";
import { AddToAsk, ToAskAdded } from "../src/task/add-to-ask.command.ts";
import { AddWaitingOn, WaitingOnAdded } from "../src/task/add-waiting-on.command.ts";
import { ClearToAsk, NotToAsk, ToAskCleared } from "../src/task/clear-to-ask.command.ts";
import { WaitingOnCleared } from "../src/task/clear-waiting-on.command.ts";
import { CompleteTask, TaskCompleted } from "../src/task/complete-task.command.ts";
import { ReopenTask, TaskReopened } from "../src/task/reopen-task.command.ts";
import { ReadyTasks } from "../src/task/ready-tasks.query.ts";
import { WaitingByPerson } from "../src/task/waiting-by-person.query.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { TaskIsCompleted } from "../src/task/task-is-completed.rejection.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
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
  storyStart,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const at = { spaceId: ana, projectId: website };
const onHomepage = { ...at, taskId: homepage };
const actor = anaInClaudeCode;
const anasPeople = PeopleDirectory.ref(ana);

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

const homepageWithPeople = [
  Story.given(anasTaskIndex, indexed(homepage)),
  Story.given(
    anasPeople,
    new PersonCreated({ ...cites, personId: carla, name: "Carla Diaz", actor }),
    new PersonCreated({ ...cites, personId: dan, name: "Dan Ito", actor }),
  ),
  Story.given(anasWebsite, websiteCreated, created(homepage)),
  Story.provide(CurrentActor, actor),
  citing,
  Story.provide(KnownPeople, [carla, dan]),
] as const;

describe("AddToAsk", () => {
  it.effect("records a person to ask, shown in TaskContext and ProjectOutline, once", () =>
    story(
      ...homepageWithPeople,
      Story.when(new AddToAsk({ ...cites, ...onHomepage, personId: carla })),
      Story.then(
        anasWebsite,
        new ToAskAdded({ ...cites, taskId: homepage, personId: carla, actor }),
      ),
      Story.when(new AddToAsk({ ...cites, ...onHomepage, personId: dan })),
      Story.then(anasWebsite, new ToAskAdded({ ...cites, taskId: homepage, personId: dan, actor })),
      Story.when(new AddToAsk({ ...cites, ...onHomepage, personId: carla })),
      Story.then(anasWebsite),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.toAsk).toEqual([carla, dan]);
      }),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.tasks.map((task) => task.toAsk)).toEqual([[carla, dan]]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.map(({ outcome }) => outcome)).toEqual([
          expect.objectContaining({ event: expect.objectContaining({ _tag: "TaskCreated" }) }),
          { _tag: "Applied", event: { _tag: "ToAskAdded", taskId: homepage, personId: carla } },
          { _tag: "Applied", event: { _tag: "ToAskAdded", taskId: homepage, personId: dan } },
        ]);
      }),
    ),
  );

  it.effect("rejects a completed task and a person who isn't in your directory", () =>
    story(
      ...homepageWithPeople,
      Story.when(new AddToAsk({ ...cites, ...onHomepage, personId: eve })),
      Story.rejected(new NoSuchPerson({ personId: eve })),
      Story.given(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: homepage, resolution: "done", actor }),
      ),
      Story.when(new AddToAsk({ ...cites, ...onHomepage, personId: carla })),
      Story.rejected(new TaskIsCompleted({ taskId: homepage })),
      Story.then(anasWebsite),
    ),
  );
});

describe("ClearToAsk", () => {
  const toAskCarlaAndDan = Story.given(
    anasWebsite,
    new ToAskAdded({ ...cites, taskId: homepage, personId: carla, actor }),
    new ToAskAdded({ ...cites, taskId: homepage, personId: dan, actor }),
  );

  it.effect("clears one person to ask, leaving the others", () =>
    story(
      ...homepageWithPeople,
      toAskCarlaAndDan,
      Story.when(new ClearToAsk({ ...cites, ...onHomepage, personId: carla })),
      Story.then(
        anasWebsite,
        new ToAskCleared({ ...cites, taskId: homepage, personId: carla, actor }),
      ),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.toAsk).toEqual([dan]);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toEqual({
          _tag: "Applied",
          event: { _tag: "ToAskCleared", taskId: homepage, personId: carla },
        });
      }),
    ),
  );

  it.effect("rejects a person the task has nothing to ask, listing its toAsk", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new ToAskAdded({ ...cites, taskId: homepage, personId: dan, actor }),
      ),
      Story.when(new ClearToAsk({ ...cites, ...onHomepage, personId: carla })),
      Story.rejected(new NotToAsk({ taskId: homepage, personId: carla, toAsk: [dan] })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("clears one left on a completed task, as a late note", () =>
    story(
      ...homepageWithPeople,
      toAskCarlaAndDan,
      Story.given(
        anasWebsite,
        new TaskCompleted({ ...cites, taskId: homepage, resolution: "done", actor }),
      ),
      Story.when(new ClearToAsk({ ...cites, ...onHomepage, personId: dan })),
      Story.then(
        anasWebsite,
        new ToAskCleared({ ...cites, taskId: homepage, personId: dan, late: true, actor }),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
        expect(page.entries.at(-1)?.outcome).toEqual({
          _tag: "Applied",
          event: { _tag: "ToAskCleared", taskId: homepage, personId: dan, late: true },
          late: true,
        });
      }),
    ),
  );
});

describe("AddWaitingOn on a person to ask", () => {
  const onCarla = { _tag: "Person", personId: carla } as const;
  const toAskCarla = Story.given(
    anasWebsite,
    new ToAskAdded({ ...cites, taskId: homepage, personId: carla, actor }),
  );
  const tagsLogged = (tags: ReadonlyArray<string>) =>
    Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
      expect(
        page.entries.flatMap(({ outcome }) =>
          outcome._tag === "Applied" ? [outcome.event._tag] : [],
        ),
      ).toEqual(tags);
    });

  it.effect("clears the person's to ask, then adds the wait", () =>
    story(
      ...homepageWithPeople,
      toAskCarla,
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.then(
        anasWebsite,
        new ToAskCleared({ ...cites, taskId: homepage, personId: carla, actor }),
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
      ),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.task.toAsk).toEqual([]);
      }),
      tagsLogged(["TaskCreated", "ToAskAdded", "ToAskCleared", "WaitingOnAdded"]),
    ),
  );

  it.effect("only clears the to ask when the same wait is already there", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new WaitingOnAdded({ ...cites, taskId: homepage, on: onCarla, followUpOn: null, actor }),
        new ToAskAdded({ ...cites, taskId: homepage, personId: carla, actor }),
      ),
      Story.when(new AddWaitingOn({ ...cites, ...onHomepage, on: onCarla })),
      Story.then(
        anasWebsite,
        new ToAskCleared({ ...cites, taskId: homepage, personId: carla, actor }),
      ),
      tagsLogged(["TaskCreated", "WaitingOnAdded", "ToAskAdded", "ToAskCleared"]),
    ),
  );
});

describe("CompleteTask on a task with people to ask", () => {
  const why = { ...cites, reason: "Hero dropped" };

  it.effect(
    "clears them after its waits and before completing, and a reopen leaves them cleared",
    () =>
      story(
        ...homepageWithPeople,
        Story.given(
          anasWebsite,
          created(hero, homepage),
          new WaitingOnAdded({
            ...cites,
            taskId: homepage,
            on: { _tag: "Text", text: "Legal" },
            followUpOn: null,
            actor,
          }),
          new ToAskAdded({ ...cites, taskId: homepage, personId: dan, actor }),
          new ToAskAdded({ ...cites, taskId: homepage, personId: carla, actor }),
        ),
        Story.when(new CompleteTask({ ...why, ...onHomepage, force: true })),
        Story.then(
          anasWebsite,
          new WaitingOnCleared({
            ...why,
            taskId: homepage,
            on: { _tag: "Text", text: "Legal" },
            actor,
          }),
          new ToAskCleared({ ...why, taskId: homepage, personId: dan, actor }),
          new ToAskCleared({ ...why, taskId: homepage, personId: carla, actor }),
          new TaskCompleted({
            ...why,
            taskId: homepage,
            completedAt: storyStart,
            resolution: "done",
            overrodeOpenSubtasks: [hero],
            actor,
          }),
        ),
        Story.query(TaskActivityLog, { taskId: homepage }, (page) => {
          expect(
            page.entries.flatMap(({ outcome, reason }) =>
              outcome._tag === "Applied" && outcome.event._tag === "ToAskCleared"
                ? [{ reason, outcome }]
                : [],
            ),
          ).toEqual([
            {
              reason: "Hero dropped",
              outcome: {
                _tag: "Applied",
                event: { _tag: "ToAskCleared", taskId: homepage, personId: dan },
              },
            },
            {
              reason: "Hero dropped",
              outcome: {
                _tag: "Applied",
                event: { _tag: "ToAskCleared", taskId: homepage, personId: carla },
              },
            },
          ]);
        }),
        Story.when(new ReopenTask({ ...cites, ...onHomepage })),
        Story.then(anasWebsite, new TaskReopened({ ...cites, taskId: homepage, actor })),
        Story.query(TaskContext, { taskId: homepage }, (context) => {
          expect(context.task.toAsk).toEqual([]);
        }),
      ),
  );
});

describe("ReadyTasks", () => {
  it.effect("keeps a task with a person to ask, as asking can happen now", () =>
    story(
      ...homepageWithPeople,
      Story.given(
        anasWebsite,
        new ToAskAdded({ ...cites, taskId: homepage, personId: carla, actor }),
      ),
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(result.tasks.map((task) => task.taskId)).toEqual([homepage]);
      }),
    ),
  );
});

describe("WaitingByPerson's toAsk", () => {
  const toAsk = (taskId: TaskId, personId: typeof carla) =>
    new ToAskAdded({ ...cites, taskId, personId, actor });
  const entry = (projectId: typeof website, taskId: TaskId, parentId: TaskId | null = null) => ({
    projectId,
    taskId,
    title: taskId,
    status: "open",
    parentId,
  });

  it.effect(
    "lists people with only a to ask, by project and then task order, skipping completed tasks",
    () =>
      story(
        ...homepageWithPeople,
        Story.given(anasWebsite, created(footer), created(hero, homepage)),
        Story.given(
          anasShop,
          new ProjectCreated({ ...cites, name: "Shop", actor }),
          created(checkout),
          toAsk(checkout, carla),
        ),
        Story.given(
          anasWebsite,
          toAsk(footer, carla),
          toAsk(hero, carla),
          toAsk(homepage, carla),
          toAsk(hero, dan),
          new TaskCompleted({ ...cites, taskId: hero, resolution: "done", actor }),
        ),
        Story.query(WaitingByPerson, {}, (result) => {
          expect(result).toEqual({
            people: [
              {
                personId: carla,
                name: "Carla Diaz",
                tasks: [],
                toAsk: [entry(website, homepage), entry(website, footer), entry(shop, checkout)],
              },
            ],
          });
        }),
        Story.given(anasWebsite, toAsk(footer, dan)),
        Story.query(WaitingByPerson, { personId: dan }, (result) => {
          expect(result).toEqual({
            people: [
              { personId: dan, name: "Dan Ito", tasks: [], toAsk: [entry(website, footer)] },
            ],
          });
        }),
      ),
  );
});

describe("a stored task", () => {
  it("decodes without toAsk, as none", () => {
    const decode = Schema.decodeUnknownSync(Schema.toCodecJson(Task));
    const stored = {
      taskId: homepage,
      title: "Homepage",
      description: "",
      status: "open",
      level: "untriaged",
      sectionId: null,
      parentId: null,
      requestedBy: [],
      waitingOn: [],
      blockedBy: [],
      followUpOf: [],
      relatesTo: [],
      notes: [],
    };
    expect(decode(stored).toAsk).toEqual([]);
  });
});
