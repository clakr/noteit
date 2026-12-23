import { describe, expect, it } from "@effect/vitest";
import type * as Domain from "@alchemy.run/domain";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import type { Project } from "../src/project/project.aggregate.ts";
import { SourceCreated } from "../src/source/create-source.command.ts";
import { LogRead, ReadLogged } from "../src/source/log-read.command.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { SourceId, sourceKey } from "../src/source/source.id.ts";
import { BlockerAdded } from "../src/task/add-blocker.command.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskReopened } from "../src/task/reopen-task.command.ts";
import { TaskStarted } from "../src/task/start-task.command.ts";
import { StopTask, TaskStopped } from "../src/task/stop-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anasWebsite,
  cites,
  citing,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInClaudeCode;
const why = { ...cites, reason: "Checking supplier prices" };

const chat = SourceId.make("s-chat");
const anasChat = Source.ref(sourceKey(ana, chat));
const chatCreated = new SourceCreated({
  name: "Supplier chat",
  kind: { _tag: "whatsapp" },
  projectIds: [website],
  personIds: [],
  actor,
});

const homepage = TaskId.make("t-homepage");
const hero = TaskId.make("t-hero");
const heroCopy = TaskId.make("t-hero-copy");
const footer = TaskId.make("t-footer");

const created = (taskId: TaskId, title: string, parentId: TaskId | null = null) =>
  new TaskCreated({
    ...cites,
    taskId,
    title,
    description: "",
    sectionId: null,
    parentId,
    actor,
  });

const from = DateTime.makeUnsafe("2026-12-10T10:00:00Z");
const to = DateTime.makeUnsafe("2026-12-20T18:30:00Z");

const blocked = (taskId: TaskId, blockerId: TaskId) =>
  new BlockerAdded({ ...cites, taskId, blockerId, actor });
const startedVia = (taskId: TaskId, subtaskId: TaskId) =>
  new TaskStarted({ ...why, taskId, viaSubtaskId: subtaskId, actor });

const readFor = (taskId: TaskId) =>
  Story.when(
    new LogRead({
      ...why,
      spaceId: ana,
      sourceId: chat,
      projectId: website,
      from,
      to,
      forTaskId: taskId,
    }),
  );
const readLogged = (taskId: TaskId) =>
  new ReadLogged({ ...why, projectId: website, from, to, forTaskId: taskId, actor });

const thenOnly = (...events: ReadonlyArray<Domain.Aggregate.EventOf<typeof Project>>) =>
  [Story.then(anasWebsite, ...events), Story.then(anasWebsite)] as const;

const homepageTree = [
  Story.given(
    anasWebsite,
    websiteCreated,
    created(homepage, "Launch the homepage"),
    created(hero, "Build the hero", homepage),
    created(heroCopy, "Write the hero copy", hero),
    created(footer, "Build the footer", homepage),
  ),
  Story.given(anasChat, chatCreated),
  Story.provide(CurrentActor, actor),
  citing,
] as const;

describe("LogRead for an open task", () => {
  it.effect("starts the task in the same write, with the read's attribution", () =>
    story(
      ...homepageTree,
      readFor(footer),
      Story.then(anasChat, readLogged(footer)),
      ...thenOnly(
        new TaskStarted({ ...why, taskId: footer, actor }),
        new TaskStarted({ ...why, taskId: homepage, viaSubtaskId: footer, actor }),
      ),
    ),
  );

  it.effect("reopens and starts a completed ancestor, crediting the subtask", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: hero, actor })),
      readFor(heroCopy),
      Story.then(anasChat, readLogged(heroCopy)),
      ...thenOnly(
        new TaskStarted({ ...why, taskId: heroCopy, actor }),
        new TaskReopened({ ...why, taskId: hero, viaSubtaskId: heroCopy, actor }),
        startedVia(hero, heroCopy),
        startedVia(homepage, heroCopy),
      ),
    ),
  );

  it.effect("starts it past a blocker of an ancestor already in progress", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        blocked(homepage, footer),
        new TaskStarted({ ...cites, taskId: homepage, actor }),
      ),
      readFor(heroCopy),
      Story.then(anasChat, readLogged(heroCopy)),
      ...thenOnly(new TaskStarted({ ...why, taskId: heroCopy, actor }), startedVia(hero, heroCopy)),
    ),
  );
});

describe("LogRead for a task that isn't open", () => {
  it.effect("only logs the read for a task in progress", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, new TaskStarted({ ...cites, taskId: footer, actor })),
      readFor(footer),
      Story.then(anasChat, readLogged(footer)),
      Story.then(anasWebsite),
    ),
  );

  it.effect("only logs the read for a completed task", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, new TaskCompleted({ ...cites, taskId: footer, actor })),
      readFor(footer),
      Story.then(anasChat, readLogged(footer)),
      Story.then(anasWebsite),
    ),
  );
});

describe("LogRead for a blocked task", () => {
  it.effect("logs the read and starts nothing when the task is blocked", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, blocked(heroCopy, footer)),
      readFor(heroCopy),
      Story.then(anasChat, readLogged(heroCopy)),
      Story.then(anasWebsite),
    ),
  );

  it.effect("starts nothing when an ancestor it would start is blocked", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, blocked(homepage, footer)),
      readFor(heroCopy),
      Story.then(anasChat, readLogged(heroCopy)),
      Story.then(anasWebsite),
    ),
  );

  it.effect("reopens nothing when an ancestor it would reopen is blocked", () =>
    story(
      ...homepageTree,
      Story.given(
        anasWebsite,
        blocked(hero, footer),
        new TaskCompleted({ ...cites, taskId: hero, actor }),
      ),
      readFor(heroCopy),
      Story.then(anasChat, readLogged(heroCopy)),
      Story.then(anasWebsite),
    ),
  );
});

describe("StopTask", () => {
  it("needs a reason", () => {
    const decode = Schema.decodeUnknownExit(Schema.toCodecJson(StopTask));
    const stop = { _tag: "StopTask", spaceId: ana, projectId: website, taskId: footer, ...cites };
    expect(decode(stop)._tag).toBe("Failure");
    expect(decode({ ...stop, reason: "Started by mistake" })._tag).toBe("Success");
  });

  it.effect("records the reason", () =>
    story(
      ...homepageTree,
      Story.given(anasWebsite, new TaskStarted({ ...cites, taskId: footer, actor })),
      Story.when(
        new StopTask({
          ...cites,
          spaceId: ana,
          projectId: website,
          taskId: footer,
          reason: "Started by mistake",
        }),
      ),
      ...thenOnly(
        new TaskStopped({ ...cites, taskId: footer, reason: "Started by mistake", actor }),
      ),
    ),
  );

  it("still decodes a stored stop without a reason", () => {
    const decode = Schema.decodeUnknownSync(Schema.toCodecJson(TaskStopped));
    expect(decode({ _tag: "TaskStopped", taskId: footer, actor })).toMatchObject({
      taskId: footer,
    });
  });
});
