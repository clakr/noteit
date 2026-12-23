import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import { SourceCreated } from "../src/source/create-source.command.ts";
import { GetProjectReads } from "../src/source/get-project-reads.query.ts";
import { LogRead, ReadLogged, SourceKindHasNoReads } from "../src/source/log-read.command.ts";
import { SourceUnlinkedFromProject } from "../src/source/unlink-source-from-project.command.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { SourceId, sourceKey } from "../src/source/source.id.ts";
import { TaskCompleted } from "../src/task/complete-task.command.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { TaskContext } from "../src/task/task-context.query.ts";
import { TaskStarted } from "../src/task/start-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  anaInClaudeCode,
  anasShop,
  anasWebsite,
  ana,
  cites,
  citing,
  storyOptions,
  storyStart,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInClaudeCode;
const chat = SourceId.make("s-chat");
const anasChat = Source.ref(sourceKey(ana, chat));
const ofChat = { spaceId: ana, sourceId: chat, projectId: website };
const chatCreated = new SourceCreated({
  name: "Supplier chat",
  kind: { _tag: "whatsapp" },
  projectIds: [website],
  personIds: [],
  actor,
});

const depot = SourceId.make("s-depot");
const anasDepot = Source.ref(sourceKey(ana, depot));
const depotCreated = new SourceCreated({ ...chatCreated, name: "Depot chat" });

const prices = TaskId.make("t-prices");
const delivery = TaskId.make("t-delivery");
const shelves = TaskId.make("t-shelves");
const unknown = TaskId.make("t-unknown");
const created = (taskId: TaskId, title: string) =>
  new TaskCreated({
    ...cites,
    taskId,
    title,
    description: "",
    sectionId: null,
    parentId: null,
    actor,
  });

const at = (iso: string) => DateTime.makeUnsafe(iso);
const dec10 = at("2026-12-10T10:00:00Z");
const dec15 = at("2026-12-15T09:00:00Z");
const dec20 = at("2026-12-20T18:30:00Z");
const dec25 = at("2026-12-25T12:00:00Z");

const read = (from: DateTime.Utc, to: DateTime.Utc, forTaskId?: TaskId) =>
  new ReadLogged({
    ...cites,
    projectId: website,
    from,
    to,
    ...(forTaskId === undefined ? {} : { forTaskId }),
    actor,
  });

describe("LogRead for one task", () => {
  it.effect("logs a read done for a task in the project", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, from: dec10, to: dec20, forTaskId: prices })),
      Story.then(anasChat, read(dec10, dec20, prices)),
      Story.then(anasWebsite, new TaskStarted({ ...cites, taskId: prices, actor })),
    ),
  );

  it.effect("rejects a task that isn't in the project", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(
        anasShop,
        new ProjectCreated({ ...cites, name: "Shop", actor }),
        created(shelves, "Stock the shelves"),
      ),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, from: dec10, to: dec20, forTaskId: shelves })),
      Story.rejected(new NoSuchTask({ taskId: shelves })),
      Story.then(anasChat),
    ),
  );

  it.effect("rejects a task that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, from: dec10, to: dec20, forTaskId: unknown })),
      Story.rejected(new NoSuchTask({ taskId: unknown })),
      Story.then(anasChat),
    ),
  );

  it.effect("rejects a source that has no reads before checking the task", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(
        anasChat,
        new SourceCreated({ ...chatCreated, kind: { _tag: "meeting", date: "2026-12-15" } }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, from: dec10, to: dec20, forTaskId: unknown })),
      Story.rejected(
        new SourceKindHasNoReads({
          sourceId: chat,
          kind: { _tag: "meeting", date: "2026-12-15" },
        }),
      ),
      Story.then(anasChat),
    ),
  );

  it.effect("takes a completed task", () =>
    story(
      Story.given(
        anasWebsite,
        websiteCreated,
        created(prices, "Update the price list"),
        new TaskCompleted({ ...cites, taskId: prices, actor }),
      ),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, from: dec10, to: dec20, forTaskId: prices })),
      Story.then(anasChat, read(dec10, dec20, prices)),
    ),
  );
});

describe("GetProjectReads with reads for one task", () => {
  it.effect("lists a read for a task with the rest, and leaves it out of the cursor", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(anasChat, chatCreated, read(dec15, dec20), read(dec10, dec25, prices)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, { spaceId: ana, projectId: website }, (result) => {
        const [source] = result.sources;
        expect(source?.cursor).toEqual(dec20);
        expect(source?.reads.map(({ from, to, forTaskId }) => ({ from, to, forTaskId }))).toEqual([
          { from: dec10, to: dec25, forTaskId: prices },
          { from: dec15, to: dec20, forTaskId: undefined },
        ]);
      }),
    ),
  );

  it.effect("keeps the cursor at a gap that only a task read covers", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(
        anasChat,
        chatCreated,
        read(dec10, dec15),
        read(dec20, dec25),
        read(dec15, dec20, prices),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, { spaceId: ana, projectId: website }, (result) =>
        expect(result.sources[0]?.cursor).toEqual(dec15),
      ),
    ),
  );

  it.effect("has no cursor while every read is for a task", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(anasChat, chatCreated, read(dec10, dec25, prices)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, { spaceId: ana, projectId: website }, (result) =>
        expect(result.sources[0]?.cursor).toBeNull(),
      ),
    ),
  );
});

describe("TaskContext reads", () => {
  it.effect("lists the reads done for the task, and no others", () =>
    story(
      Story.given(
        anasWebsite,
        websiteCreated,
        created(prices, "Update the price list"),
        created(delivery, "Book the delivery"),
      ),
      Story.given(
        anasChat,
        chatCreated,
        read(dec15, dec20, prices),
        read(dec10, dec25),
        read(dec10, dec15, delivery),
        read(dec10, dec15, prices),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(TaskContext, { spaceId: ana, projectId: website, taskId: prices }, (result) =>
        expect(result.reads).toEqual([
          { sourceId: chat, from: dec10, to: dec15, at: storyStart },
          { sourceId: chat, from: dec15, to: dec20, at: storyStart },
        ]),
      ),
    ),
  );

  it.effect("lists the task's reads of every linked source, ordered by from", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(anasChat, chatCreated, read(dec15, dec20, prices)),
      Story.given(anasDepot, depotCreated, read(dec10, dec15, prices), read(dec20, dec25, prices)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(TaskContext, { spaceId: ana, projectId: website, taskId: prices }, (result) =>
        expect(result.reads).toEqual([
          { sourceId: depot, from: dec10, to: dec15, at: storyStart },
          { sourceId: chat, from: dec15, to: dec20, at: storyStart },
          { sourceId: depot, from: dec20, to: dec25, at: storyStart },
        ]),
      ),
    ),
  );

  it.effect("hides reads of a source no longer linked to the project", () =>
    story(
      Story.given(anasWebsite, websiteCreated, created(prices, "Update the price list")),
      Story.given(anasChat, chatCreated, read(dec15, dec20, prices)),
      Story.given(
        anasDepot,
        depotCreated,
        read(dec10, dec15, prices),
        new SourceUnlinkedFromProject({ ...cites, projectId: website, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(TaskContext, { spaceId: ana, projectId: website, taskId: prices }, (result) =>
        expect(result.reads).toEqual([{ sourceId: chat, from: dec15, to: dec20, at: storyStart }]),
      ),
    ),
  );
});
