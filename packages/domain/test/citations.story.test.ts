import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { TaskActivityLog } from "../src/activity/task-activity-log.query.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import { CreatePerson } from "../src/people/create-person.command.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { RenameProject } from "../src/project/rename-project.command.ts";
import { ChangeSourceKind, SourceKindChanged } from "../src/source/change-source-kind.command.ts";
import { Citation } from "../src/source/citation.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import { CreateSource, SourceCreated } from "../src/source/create-source.command.ts";
import { GetProjectReads } from "../src/source/get-project-reads.query.ts";
import { GetSource } from "../src/source/get-source.query.ts";
import { LinkSourceToProject } from "../src/source/link-source-to-project.command.ts";
import { LogRead, ReadLogged } from "../src/source/log-read.command.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { ReadEndsBeforeItStarts } from "../src/source/read-ends-before-it-starts.rejection.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { sourceKey } from "../src/source/source.id.ts";
import type { SourceKind } from "../src/source/source-kind.ts";
import { SourceKindHasNoMessages } from "../src/source/source-kind-has-no-messages.rejection.ts";
import { CreateTask, TaskCreated } from "../src/task/create-task.command.ts";
import { StartTask, TaskStarted } from "../src/task/start-task.command.ts";
import {
  ana,
  anaInClaudeCode,
  anasTaskIndex,
  anasWebsite,
  benInClaudeCode,
  callSource,
  carla,
  chat,
  homepage,
  indexed,
  storyOptions,
  website,
  websiteCreated,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const actor = anaInClaudeCode;
const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };

const anasChat = Source.ref(sourceKey(ana, chat));
const anasCall = Source.ref(sourceKey(ana, callSource));
const whatsapp: SourceKind = { _tag: "whatsapp" };
const relayed: SourceKind = { _tag: "relayed", date: "2026-12-15" };
const meeting: SourceKind = { _tag: "meeting", date: "2026-12-15" };

const chatCreated = new SourceCreated({
  name: "Website team chat",
  kind: whatsapp,
  projectIds: [website],
  personIds: [],
  actor,
});
const callCreated = new SourceCreated({
  name: "Call with the client",
  kind: relayed,
  projectIds: [],
  personIds: [],
  actor,
});

const citedCall = (kind: SourceKind) => ({
  _tag: "Cited",
  sourceId: callSource,
  name: "Call with the client",
  kind,
});

const at = (iso: string) => DateTime.makeUnsafe(iso);
const dec15 = at("2026-12-15T09:00:00Z");
const dec20 = at("2026-12-20T18:30:00Z");

const homepageCreated = (provenance: Partial<Pick<TaskCreated, "source">> = {}) =>
  new TaskCreated({
    taskId: homepage,
    title: "Homepage",
    description: "",
    sectionId: null,
    parentId: null,
    actor,
    ...provenance,
  });

describe("citing a source", () => {
  it.effect("records the cited source and the range of messages a task came from", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, { sourceId: chat, kind: whatsapp }),
      Story.when(
        new CreateTask({
          ...onHomepage,
          title: "Homepage",
          source: { sourceId: chat, from: dec15, to: dec20 },
        }),
      ),
      Story.then(
        anasWebsite,
        homepageCreated({ source: { sourceId: chat, from: dec15, to: dec20 } }),
      ),
      Story.then(anasTaskIndex, indexed(homepage)),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        {
          actor,
          source: {
            _tag: "Cited",
            sourceId: chat,
            name: "Website team chat",
            kind: whatsapp,
            from: dec15,
            to: dec20,
          },
          outcome: { _tag: "Applied", event: { _tag: "TaskCreated", taskId: homepage } },
        },
      ]),
    ),
  );

  it.effect("accepts a range of one message", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, { sourceId: chat, kind: whatsapp }),
      Story.when(
        new CreateTask({
          ...onHomepage,
          title: "Homepage",
          source: { sourceId: chat, from: dec15, to: dec15 },
        }),
      ),
      Story.then(
        anasWebsite,
        homepageCreated({ source: { sourceId: chat, from: dec15, to: dec15 } }),
      ),
      Story.then(anasTaskIndex, indexed(homepage)),
    ),
  );

  it.effect("cites a source without reads, with no range", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasCall, callCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, { sourceId: callSource, kind: relayed }),
      Story.when(
        new CreateTask({ ...onHomepage, title: "Homepage", source: { sourceId: callSource } }),
      ),
      Story.then(anasWebsite, homepageCreated({ source: { sourceId: callSource } })),
      Story.then(anasTaskIndex, indexed(homepage)),
    ),
  );

  it.effect("rejects a range on a source whose kind has no messages", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasCall, callCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, { sourceId: callSource, kind: relayed }),
      Story.when(
        new CreateTask({
          ...onHomepage,
          title: "Homepage",
          source: { sourceId: callSource, from: dec15, to: dec20 },
        }),
      ),
      Story.rejected(new SourceKindHasNoMessages({ sourceId: callSource, kind: relayed })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a range that ends before it starts", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, { sourceId: chat, kind: whatsapp }),
      Story.when(
        new CreateTask({
          ...onHomepage,
          title: "Homepage",
          source: { sourceId: chat, from: dec20, to: dec15 },
        }),
      ),
      Story.rejected(new ReadEndsBeforeItStarts({ from: dec20, to: dec15 })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a source that isn't in the space", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, null),
      Story.when(new CreateTask({ ...onHomepage, title: "Homepage", source: { sourceId: chat } })),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("keeps another user out of the space before looking at the source", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.provide(CitedSource, null),
      Story.when(new CreateTask({ ...onHomepage, title: "Homepage", source: { sourceId: chat } })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: benInClaudeCode.userId })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("checks the citation on a person, a read and a source change too", () => {
    return story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, null),
      Story.provide(KnownPeople, []),
      Story.when(
        new CreatePerson({
          spaceId: ana,
          personId: carla,
          name: "Carla",
          source: { sourceId: chat },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
      Story.when(
        new LogRead({
          spaceId: ana,
          sourceId: chat,
          projectId: website,
          from: dec15,
          to: dec20,
          source: { sourceId: callSource },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: callSource })),
      Story.when(
        new ChangeSourceKind({
          spaceId: ana,
          sourceId: chat,
          kind: meeting,
          source: { sourceId: callSource },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: callSource })),
      Story.then(PeopleDirectory.ref(ana)),
      Story.then(anasChat),
    );
  });

  it.effect("checks the citation even when the write would change nothing", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, null),
      Story.when(
        new RenameProject({
          spaceId: ana,
          projectId: website,
          name: "Website",
          source: { sourceId: callSource },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: callSource })),
      Story.when(
        new ChangeSourceKind({
          spaceId: ana,
          sourceId: chat,
          kind: whatsapp,
          source: { sourceId: callSource },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: callSource })),
      Story.when(
        new LinkSourceToProject({
          spaceId: ana,
          sourceId: chat,
          projectId: website,
          source: { sourceId: callSource },
        }),
      ),
      Story.rejected(new NoSuchSource({ sourceId: callSource })),
      Story.then(anasWebsite),
      Story.then(anasChat),
    ),
  );

  it.effect("lets a source be created, linked and reclassified without citing one", () =>
    story(
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, null),
      Story.provide(KnownPeople, []),
      Story.when(
        new CreateSource({
          spaceId: ana,
          sourceId: callSource,
          name: "Call with the client",
          kind: relayed,
        }),
      ),
      Story.when(new ChangeSourceKind({ spaceId: ana, sourceId: callSource, kind: meeting })),
      Story.then(
        anasCall,
        callCreated,
        new SourceKindChanged({ kind: meeting, previousKind: relayed, actor }),
      ),
    ),
  );
});

describe("showing citations", () => {
  it.effect("shows each citation with its source's current name and kind", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      Story.given(
        anasWebsite,
        websiteCreated,
        homepageCreated({ source: { sourceId: callSource } }),
      ),
      Story.given(anasCall, callCreated),
      Story.provide(CurrentActor, actor),
      Story.provide(CitedSource, { sourceId: callSource, kind: relayed }),
      Story.when(new ChangeSourceKind({ spaceId: ana, sourceId: callSource, kind: meeting })),
      Story.then(anasCall, new SourceKindChanged({ kind: meeting, previousKind: relayed, actor })),
      Story.when(new StartTask({ ...onHomepage, source: { sourceId: callSource } })),
      Story.then(
        anasWebsite,
        new TaskStarted({ taskId: homepage, actor, source: { sourceId: callSource } }),
      ),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        {
          source: {
            _tag: "Cited",
            sourceId: callSource,
            name: "Call with the client",
            kind: meeting,
          },
          outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } },
        },
        {
          source: {
            _tag: "Cited",
            sourceId: callSource,
            name: "Call with the client",
            kind: meeting,
          },
          outcome: { _tag: "Applied", event: { _tag: "TaskStarted" } },
        },
      ]),
    ),
  );

  it.effect("shows a write from before sources, with free-text source or none", () =>
    story(
      Story.given(anasTaskIndex, indexed(homepage)),
      Story.given(
        anasWebsite,
        websiteCreated,
        homepageCreated({ source: { _tag: "Relayed", text: "<message from a person on a date>" } }),
        new TaskStarted({ taskId: homepage, actor }),
      ),
      Story.provide(CurrentActor, actor),
      Story.query(TaskActivityLog, { taskId: homepage }, [
        {
          source: { _tag: "Relayed", text: "<message from a person on a date>" },
          outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } },
        },
        { outcome: { _tag: "Applied", event: { _tag: "TaskStarted" } } },
      ]),
    ),
  );

  it.effect("shows the citations on a source's kind changes and on reads", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(
        anasChat,
        chatCreated,
        new ReadLogged({
          projectId: website,
          from: dec15,
          to: dec20,
          actor,
          source: { sourceId: callSource },
        }),
        new SourceKindChanged({
          kind: meeting,
          previousKind: whatsapp,
          actor,
          source: { sourceId: callSource },
        }),
      ),
      Story.given(anasCall, callCreated),
      Story.provide(CurrentActor, actor),
      Story.query(GetProjectReads, { projectId: website }, (result) =>
        expect(
          result.sources.map(({ sourceId, reads }) => ({
            sourceId,
            sources: reads.map((read) => read.source),
          })),
        ).toEqual([{ sourceId: chat, sources: [citedCall(relayed)] }]),
      ),
      Story.query(GetSource, { sourceId: chat }, (result) =>
        expect(result.kindHistory.map(({ kind, source }) => ({ kind, source }))).toEqual([
          { kind: whatsapp, source: undefined },
          { kind: meeting, source: citedCall(relayed) },
        ]),
      ),
    ),
  );
});

describe("stored citations", () => {
  const decodeStored = Schema.decodeUnknownSync(Schema.toCodecJson(TaskCreated));
  const stored = {
    _tag: "TaskCreated",
    taskId: homepage,
    title: "Homepage",
    description: "",
    sectionId: null,
    parentId: null,
    actor,
  };

  it("decodes a free-text source as relayed, keeping its text", () => {
    expect(decodeStored({ ...stored, source: "<message from a person on a date>" }).source).toEqual(
      {
        _tag: "Relayed",
        text: "<message from a person on a date>",
      },
    );
  });

  it("decodes a write with no source as it is", () => {
    expect(decodeStored(stored).source).toBeUndefined();
  });

  it("decodes a citation with its range", () => {
    expect(
      decodeStored({
        ...stored,
        source: { sourceId: chat, from: "2026-12-15T09:00:00Z", to: "2026-12-20T18:30:00Z" },
      }).source,
    ).toEqual({ sourceId: chat, from: dec15, to: dec20 });
  });
});

describe("Citation", () => {
  const decode = Schema.decodeUnknownExit(Schema.toCodecJson(Citation));

  it("takes both ends of a range or neither", () => {
    expect(decode({ sourceId: chat })._tag).toBe("Success");
    expect(
      decode({ sourceId: chat, from: "2026-12-15T09:00:00Z", to: "2026-12-15T09:00:00Z" })._tag,
    ).toBe("Success");
    expect(decode({ sourceId: chat, from: "2026-12-15T09:00:00Z" })._tag).toBe("Failure");
    expect(decode({ sourceId: chat, to: "2026-12-15T09:00:00Z" })._tag).toBe("Failure");
  });
});
