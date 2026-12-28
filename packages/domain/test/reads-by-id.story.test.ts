import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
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
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { sourceKey } from "../src/source/source.id.ts";
import { BlockedTasks } from "../src/task/blocked-tasks.query.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { FollowUpDate } from "../src/task/follow-up-date.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { ReadyTasks } from "../src/task/ready-tasks.query.ts";
import { RevisitsDue } from "../src/task/revisits-due.query.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import type { TaskId } from "../src/task/task.id.ts";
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

const created = (taskId: TaskId, actor = anaInClaudeCode) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: "Task",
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
