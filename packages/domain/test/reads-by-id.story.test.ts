import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import { OpenFyis } from "../src/note/open-fyis.query.ts";
import { TaskNotes } from "../src/note/task-notes.query.ts";
import { UploadUrl } from "../src/note/upload-url.query.ts";
import { PersonCreated } from "../src/people/create-person.command.ts";
import { FindPeople } from "../src/people/find-people.query.ts";
import { ListPeople } from "../src/people/list-people.query.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { ListProjects } from "../src/project/list-projects.query.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { ProjectOutline } from "../src/project/project-outline.query.ts";
import { SourceCreated } from "../src/source/create-source.command.ts";
import { GetProjectReads } from "../src/source/get-project-reads.query.ts";
import { GetSource } from "../src/source/get-source.query.ts";
import { ListSources } from "../src/source/list-sources.query.ts";
import { ReadLogged } from "../src/source/log-read.command.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { sourceKey } from "../src/source/source.id.ts";
import { BlockedTasks } from "../src/task/blocked-tasks.query.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { FollowUpOfAdded } from "../src/task/add-follow-up-of.command.ts";
import { FollowUpDate } from "../src/task/follow-up-date.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ManyTasksMatch } from "../src/task/many-tasks-match.rejection.ts";
import { ReadyTasks } from "../src/task/ready-tasks.query.ts";
import { RevisitsDue } from "../src/task/revisits-due.query.ts";
import { TaskIndex } from "../src/task/task-index.aggregate.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskId, TaskIdOrShort } from "../src/task/task.id.ts";
import { UntriagedTasks } from "../src/task/untriaged-tasks.query.ts";
import { WaitingByPerson } from "../src/task/waiting-by-person.query.ts";
import {
  ana,
  anaInClaudeCode,
  anasShop,
  anasTaskIndex,
  anasWebsite,
  ben,
  benInClaudeCode,
  bensWebsite,
  carla,
  chat,
  checkout,
  cites,
  dan,
  footer,
  hero,
  homepage,
  indexed,
  missingTask,
  shop,
  shot,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const june1 = FollowUpDate.make("2027-06-01");

const june1Morning = DateTime.makeUnsafe("2027-06-01T09:00:00.000Z");
const heroShortId = TaskIdOrShort.make("8bdc9eb2");

const shopHero = TaskId.make("8bdc9eb2-0000-4000-8000-000000000001");
const bensHero = TaskId.make("8bdc9eb2-0000-4000-8000-000000000002");
const uppercaseTask = TaskId.make("ABCDEF12-3456-4ABC-8DEF-ABCDEFABCDEF");

const created = (taskId: TaskId, actor = anaInClaudeCode, title = "Task") =>
  new TaskCreated({
    ...cites,
    taskId,
    title,
    description: "",
    sectionId: null,
    parentId: null,
    actor,
  });

const bothSpaces = [
  Story.given(
    anasWebsite,
    websiteCreated,
    created(homepage),
    created(hero),
    created(checkout),
    new BlockerAdded({ ...cites, taskId: homepage, blockerId: hero, actor: anaInClaudeCode }),
    new TaskCompleted({
      resolution: "done",
      ...cites,
      taskId: checkout,
      revisitOn: june1,
      actor: anaInClaudeCode,
    }),
  ),
  Story.given(anasShop, new ProjectCreated({ ...cites, name: "Shop", actor: anaInClaudeCode })),
  Story.given(anasTaskIndex, indexed(homepage)),
  Story.given(
    PeopleDirectory.ref(ana),
    new PersonCreated({ ...cites, personId: carla, name: "Carla", actor: anaInClaudeCode }),
  ),
  Story.given(
    Source.ref(sourceKey(ana, chat)),
    new SourceCreated({
      name: "Website team chat",
      kind: { _tag: "whatsapp" },
      projectIds: [website],
      personIds: [],
      actor: anaInClaudeCode,
    }),
  ),
  Story.given(
    bensWebsite,
    new ProjectCreated({ ...cites, name: "Ben's website", actor: benInClaudeCode }),
    created(footer, benInClaudeCode),
  ),
  Story.given(
    PeopleDirectory.ref(ben),
    new PersonCreated({ ...cites, personId: dan, name: "Dan", actor: benInClaudeCode }),
  ),
] as const;

describe("reads by id alone", () => {
  it.effect("finds a task's notes, context and activity from its taskId alone", () =>
    story(
      ...bothSpaces,
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.query(TaskNotes, { taskId: homepage }, { notes: [] }),
      Story.query(TaskContext, { taskId: homepage }, (context) => {
        expect(context.project).toEqual({ projectId: website, name: "Website" });
        expect(context.task.taskId).toBe(homepage);
      }),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated", taskId: homepage } } },
        { outcome: { _tag: "Applied", event: { _tag: "BlockerAdded", taskId: homepage } } },
      ]),
    ),
  );

  it.effect("finds a task from the first 8 characters of its id, answering with full ids", () =>
    story(
      ...bothSpaces,
      Story.given(
        anasWebsite,
        new FollowUpOfAdded({
          ...cites,
          taskId: checkout,
          of: hero,
          kind: "split",
          actor: anaInClaudeCode,
        }),
      ),
      Story.given(anasTaskIndex, indexed(hero)),
      Story.given(
        Source.ref(sourceKey(ana, chat)),
        new ReadLogged({
          ...cites,
          projectId: website,
          from: june1Morning,
          to: june1Morning,
          forTaskId: hero,
          actor: anaInClaudeCode,
        }),
      ),
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.query(TaskContext, { taskId: heroShortId }, (context) => {
        expect(context.task.taskId).toBe(hero);
        expect(context.relations.blocks.map((task) => task.taskId)).toEqual([homepage]);
        expect(context.relations.followedUpBy.map((task) => task.taskId)).toEqual([checkout]);
        expect(context.reads.map((read) => read.sourceId)).toEqual([chat]);
        expect(context.activity.entries).toHaveLength(3);
      }),
      Story.query(TaskNotes, { taskId: heroShortId }, { notes: [] }),
      Story.query(TaskActivityLog, { taskId: heroShortId }, [
        { outcome: { _tag: "Applied", event: { _tag: "TaskCreated", taskId: hero } } },
        {
          outcome: {
            _tag: "Applied",
            event: { _tag: "BlockerAdded", taskId: homepage, blockerId: hero },
            link: { relation: "blocks", taskId: homepage },
          },
        },
        {
          outcome: {
            _tag: "Applied",
            event: { _tag: "FollowUpOfAdded", taskId: checkout, of: hero, kind: "split" },
            link: { relation: "followed up by", taskId: checkout },
          },
        },
      ]),
    ),
  );

  it.effect("finds a task whatever the letter case of its id, as created or as sent", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(hero), created(uppercaseTask)),
      Story.given(anasTaskIndex, indexed(hero), indexed(uppercaseTask)),
      Story.provide(CurrentActor, anaInClaudeCode),
      ...[TaskId.make("8BDC9EB2-6DE5-4E9E-96AA-C0FD4218E209"), TaskIdOrShort.make("8BDC9EB2")].map(
        (sent) =>
          Story.query(TaskContext, { taskId: sent }, (context) => {
            expect(context.task.taskId).toBe(hero);
            expect(context.activity.entries).toHaveLength(1);
          }),
      ),
      ...[
        uppercaseTask,
        TaskId.make("abcdef12-3456-4abc-8def-abcdefabcdef"),
        TaskIdOrShort.make("ABCDEF12"),
        TaskIdOrShort.make("abcdef12"),
      ].flatMap((sent) => [
        Story.query(TaskContext, { taskId: sent }, (context) => {
          expect(context.task.taskId).toBe(uppercaseTask);
          expect(context.activity.entries).toHaveLength(1);
        }),
        Story.query(TaskNotes, { taskId: sent }, { notes: [] }),
        Story.query(TaskActivityLog, { taskId: sent }, [
          { outcome: { _tag: "Applied", event: { _tag: "TaskCreated", taskId: uppercaseTask } } },
        ]),
      ]),
    ),
  );

  it.effect("answers another user's task and a missing task alike, with NoSuchTask", () =>
    story(
      ...bothSpaces,
      Story.provide(CurrentActor, benInClaudeCode),
      Story.query(TaskNotes, { taskId: homepage }),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
      Story.query(TaskContext, { taskId: homepage }),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
      Story.query(TaskActivityLog, { taskId: homepage }),
      Story.rejected(new NoSuchTask({ taskId: homepage })),
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.query(TaskNotes, { taskId: missingTask }),
      Story.rejected(new NoSuchTask({ taskId: missingTask })),
      Story.query(TaskContext, { taskId: missingTask }),
      Story.rejected(new NoSuchTask({ taskId: missingTask })),
      Story.query(TaskActivityLog, { taskId: missingTask }),
      Story.rejected(new NoSuchTask({ taskId: missingTask })),
    ),
  );

  it.effect("answers a short id that matches nothing, or only another user's task, alike", () =>
    story(
      ...bothSpaces,
      Story.given(anasTaskIndex, indexed(hero)),
      ...[
        { actor: benInClaudeCode, sent: heroShortId },
        { actor: anaInClaudeCode, sent: TaskIdOrShort.make("00000000") },
      ].flatMap(({ actor, sent }) => [
        Story.provide(CurrentActor, actor),
        Story.query(TaskContext, { taskId: sent }),
        Story.rejected(new NoSuchTask({ taskId: sent })),
        Story.query(TaskNotes, { taskId: sent }),
        Story.rejected(new NoSuchTask({ taskId: sent })),
        Story.query(TaskActivityLog, { taskId: sent }),
        Story.rejected(new NoSuchTask({ taskId: sent })),
      ]),
    ),
  );

  it.effect("lists the tasks a short id matches, from any of the user's projects", () => {
    const clash = new ManyTasksMatch({
      taskId: heroShortId,
      tasks: [
        { taskId: shopHero, title: "Shop hero" },
        { taskId: hero, title: "Task" },
      ],
    });
    return story(
      ...bothSpaces,
      Story.given(anasShop, created(shopHero, anaInClaudeCode, "Shop hero")),
      Story.given(anasTaskIndex, indexed(hero), indexed(shopHero, shop)),
      Story.given(bensWebsite, created(bensHero, benInClaudeCode)),
      Story.given(TaskIndex.ref(ben), indexed(bensHero)),
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.query(TaskContext, { taskId: heroShortId }),
      Story.rejected(clash),
      Story.query(TaskNotes, { taskId: heroShortId }),
      Story.rejected(clash),
      Story.query(TaskActivityLog, { taskId: heroShortId }),
      Story.rejected(clash),
      Story.query(TaskContext, { taskId: shopHero }, (context) => {
        expect(context.task.title).toBe("Shop hero");
      }),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.query(TaskContext, { taskId: heroShortId }, (context) => {
        expect(context.task.taskId).toBe(bensHero);
      }),
    );
  });

  it.effect("finds the task with exactly the id sent, before one whose id differs in case", () => {
    const lowercaseTask = TaskId.make("abcdef12-3456-4abc-8def-abcdefabcdef");
    const mixedCase = TaskId.make("ABCDEF12-3456-4abc-8def-abcdefabcdef");
    return story(
      Story.given(anasWebsite, websiteCreated, created(lowercaseTask), created(uppercaseTask)),
      Story.given(anasTaskIndex, indexed(lowercaseTask), indexed(uppercaseTask)),
      Story.provide(CurrentActor, anaInClaudeCode),
      ...[lowercaseTask, uppercaseTask].map((sent) =>
        Story.query(TaskContext, { taskId: sent }, (context) => {
          expect(context.task.taskId).toBe(sent);
        }),
      ),
      Story.query(TaskContext, { taskId: mixedCase }),
      Story.rejected(
        new ManyTasksMatch({
          taskId: mixedCase,
          tasks: [
            { taskId: uppercaseTask, title: "Task" },
            { taskId: lowercaseTask, title: "Task" },
          ],
        }),
      ),
    );
  });

  it.effect("reads a project in the actor's own space from its projectId", () =>
    story(
      ...bothSpaces,
      Story.provide(CurrentActor, benInClaudeCode),
      Story.query(ProjectOutline, { projectId: website }, (outline) => {
        expect(outline.project).toEqual({ id: website, name: "Ben's website" });
        expect(outline.tasks.map((task) => task.id)).toEqual([footer]);
      }),
      Story.query(ReadyTasks, { projectId: website }, (result) => {
        expect(result.tasks.map((task) => task.taskId)).toEqual([footer]);
      }),
      Story.query(BlockedTasks, { projectId: website }, { tasks: [] }),
      Story.query(UntriagedTasks, { projectId: website }, (result) => {
        expect(result.tasks.map((task) => task.taskId)).toEqual([footer]);
      }),
      Story.query(GetProjectReads, { projectId: website }, { sources: [] }),
      Story.query(
        UploadUrl,
        { projectId: website, attachmentId: shot, contentType: "image/png", size: 10 },
        (upload) => {
          expect(upload.url).toContain(`pending/${ben}/${website}/${shot}`);
        },
      ),
      Story.query(ReadyTasks, { projectId: shop }),
      Story.rejected(new NoSuchProject({ projectId: shop })),
    ),
  );

  it.effect("reads the actor's own space", () =>
    story(
      ...bothSpaces,
      Story.provide(CurrentActor, benInClaudeCode),
      Story.query(ListProjects, {}, (result) => {
        expect(result.projects.map((project) => project.name)).toEqual(["Ben's website"]);
      }),
      Story.query(ListPeople, {}, { people: [{ personId: dan, name: "Dan" }] }),
      Story.query(FindPeople, { name: "a" }, { people: [{ personId: dan, name: "Dan" }] }),
      Story.query(ListSources, {}, { sources: [] }),
      Story.query(GetSource, { sourceId: chat }),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
      Story.query(RevisitsDue, { on: june1 }, { tasks: [] }),
      Story.query(
        WaitingByPerson,
        { personId: dan },
        {
          people: [{ personId: dan, name: "Dan", tasks: [], toAsk: [] }],
        },
      ),
      Story.query(OpenFyis, { personId: dan }, (result) => {
        expect(result.fyis).toEqual([]);
      }),
    ),
  );
});
