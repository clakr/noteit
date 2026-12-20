import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import { CurrentActor } from "../src/current-actor.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import { SourceCreated } from "../src/source/create-source.command.ts";
import { LogRead, ReadLogged, SourceKindHasNoReads } from "../src/source/log-read.command.ts";
import { ReadEndsBeforeItStarts } from "../src/source/read-ends-before-it-starts.rejection.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { SourceId, sourceKey } from "../src/source/source.id.ts";
import type { SourceKind } from "../src/source/source-kind.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { GetProjectReads, type ProjectReadsResult } from "../src/source/get-project-reads.query.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { SourceNotLinkedToProject } from "../src/source/unlink-source-from-project.command.ts";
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

const actor = anaInClaudeCode;
const chat = SourceId.make("s-chat");
const anasChat = Source.ref(sourceKey(ana, chat));
const ofChat = { spaceId: ana, sourceId: chat };
const ofWebsite = { spaceId: ana, projectId: website };
const chatCreated = new SourceCreated({
  name: "Website team chat",
  kind: { _tag: "whatsapp" },
  projectIds: [website],
  personIds: [],
  actor,
});

const meeting: SourceKind = { _tag: "meeting", date: "2026-12-15" };
const shopCreated = new ProjectCreated({ ...cites, name: "Shop", actor });

const at = (iso: string) => DateTime.makeUnsafe(iso);
const dec10 = at("2026-12-10T10:00:00Z");
const dec15 = at("2026-12-15T09:00:00Z");
const dec18 = at("2026-12-18T07:15:00Z");
const dec19 = at("2026-12-19T00:00:00Z");
const dec20 = at("2026-12-20T18:30:00Z");
const dec22 = at("2026-12-22T08:00:00Z");
const dec25 = at("2026-12-25T12:00:00Z");

const read = (from: DateTime.Utc, to: DateTime.Utc, projectId = website) =>
  new ReadLogged({ ...cites, projectId, from, to, actor });

const shopChat = SourceId.make("s-shop-chat");
const anasShopChat = Source.ref(sourceKey(ana, shopChat));

describe("LogRead", () => {
  it.effect("logs a read of a chat for a project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new LogRead({
          ...cites,
          ...ofChat,
          projectId: website,
          from: dec15,
          to: dec20,
          reason: "Intake",
        }),
      ),
      Story.then(
        anasChat,
        new ReadLogged({
          ...cites,
          projectId: website,
          from: dec15,
          to: dec20,
          actor,
          reason: "Intake",
        }),
      ),
    ),
  );

  it.effect("rejects a read for a project the source isn't linked to", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasShop, shopCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, projectId: shop, from: dec15, to: dec20 })),
      Story.rejected(
        new SourceNotLinkedToProject({ sourceId: chat, projectId: shop, projectIds: [website] }),
      ),
      Story.then(anasChat),
    ),
  );

  it.effect("rejects a read on a kind of source that has no reads", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, new SourceCreated({ ...chatCreated, kind: meeting })),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, projectId: website, from: dec15, to: dec20 })),
      Story.rejected(new SourceKindHasNoReads({ sourceId: chat, kind: meeting })),
      Story.then(anasChat),
    ),
  );

  it.effect(
    "rejects a read that ends before it starts, and takes one that ends where it starts",
    () =>
      story(
        Story.given(anasWebsite, websiteCreated),
        Story.given(anasChat, chatCreated),
        Story.provide(CurrentActor, actor),
        citing,
        Story.when(
          new LogRead({ ...cites, ...ofChat, projectId: website, from: dec20, to: dec15 }),
        ),
        Story.rejected(new ReadEndsBeforeItStarts({ from: dec20, to: dec15 })),
        Story.when(
          new LogRead({ ...cites, ...ofChat, projectId: website, from: dec20, to: dec20 }),
        ),
        Story.then(
          anasChat,
          new ReadLogged({ ...cites, projectId: website, from: dec20, to: dec20, actor }),
        ),
      ),
  );

  it.effect("rejects a source that isn't in the space", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, projectId: website, from: dec15, to: dec20 })),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
    ),
  );

  it.effect("keeps one user out of another user's source", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new LogRead({ ...cites, ...ofChat, projectId: website, from: dec15, to: dec20 })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasChat),
    ),
  );
});

describe("GetProjectReads", () => {
  it.effect("answers each linked source with no cursor before any read", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, ofWebsite, (result) =>
        expectEqual(result, {
          sources: [
            {
              sourceId: chat,
              name: "Website team chat",
              kind: { _tag: "whatsapp" },
              cursor: null,
              reads: [],
            },
          ],
        }),
      ),
    ),
  );

  it.effect("resumes at the last message the read saw", () =>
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
          reason: "Intake",
        }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, ofWebsite, (result) => {
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-20T18:30:00.000Z",
            reads: [["2026-12-15T09:00:00.000Z", "2026-12-20T18:30:00.000Z"]],
          },
        ]);
        expectEqual(
          result.sources[0]?.reads.map(
            ({ at: _at, commandId: _commandId, from: _from, to: _to, ...read }) => read,
          ),
          [{ actor, reason: "Intake" }],
        );
      }),
    ),
  );

  it.effect("stops the cursor at a gap until a later read fills it", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated, read(dec15, dec20), read(dec22, dec25)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, ofWebsite, (result) =>
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-20T18:30:00.000Z",
            reads: [
              ["2026-12-15T09:00:00.000Z", "2026-12-20T18:30:00.000Z"],
              ["2026-12-22T08:00:00.000Z", "2026-12-25T12:00:00.000Z"],
            ],
          },
        ]),
      ),
      Story.when(new LogRead({ ...cites, ...ofChat, projectId: website, from: dec20, to: dec22 })),
      Story.then(anasChat, read(dec20, dec22)),
      Story.query(GetProjectReads, ofWebsite, (result) =>
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-25T12:00:00.000Z",
            reads: [
              ["2026-12-15T09:00:00.000Z", "2026-12-20T18:30:00.000Z"],
              ["2026-12-20T18:30:00.000Z", "2026-12-22T08:00:00.000Z"],
              ["2026-12-22T08:00:00.000Z", "2026-12-25T12:00:00.000Z"],
            ],
          },
        ]),
      ),
    ),
  );

  it.effect("carries the cursor through overlapping reads, in any order they were logged", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(
        anasChat,
        chatCreated,
        read(dec18, dec22),
        read(dec15, dec20),
        read(dec19, dec20),
        read(dec10, dec15),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, ofWebsite, (result) =>
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-22T08:00:00.000Z",
            reads: [
              ["2026-12-10T10:00:00.000Z", "2026-12-15T09:00:00.000Z"],
              ["2026-12-15T09:00:00.000Z", "2026-12-20T18:30:00.000Z"],
              ["2026-12-18T07:15:00.000Z", "2026-12-22T08:00:00.000Z"],
              ["2026-12-19T00:00:00.000Z", "2026-12-20T18:30:00.000Z"],
            ],
          },
        ]),
      ),
    ),
  );

  it.effect("logs a read that found nothing, and moves the cursor with it", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated, read(dec15, dec20)),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new LogRead({
          ...cites,
          ...ofChat,
          projectId: website,
          from: dec20,
          to: dec22,
          reason: "Nothing new",
        }),
      ),
      Story.then(
        anasChat,
        new ReadLogged({
          ...cites,
          projectId: website,
          from: dec20,
          to: dec22,
          actor,
          reason: "Nothing new",
        }),
      ),
      Story.query(GetProjectReads, ofWebsite, (result) =>
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-22T08:00:00.000Z",
            reads: [
              ["2026-12-15T09:00:00.000Z", "2026-12-20T18:30:00.000Z"],
              ["2026-12-20T18:30:00.000Z", "2026-12-22T08:00:00.000Z"],
            ],
          },
        ]),
      ),
    ),
  );

  it.effect("never shows another project's reads of the same source", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasShop, shopCreated),
      Story.given(
        anasChat,
        new SourceCreated({ ...chatCreated, projectIds: [website, shop] }),
        read(dec15, dec20),
        read(dec10, dec25, shop),
      ),
      Story.given(
        anasShopChat,
        new SourceCreated({ ...chatCreated, name: "Shop chat", projectIds: [shop] }),
        read(dec10, dec15, shop),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, ofWebsite, (result) =>
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-20T18:30:00.000Z",
            reads: [["2026-12-15T09:00:00.000Z", "2026-12-20T18:30:00.000Z"]],
          },
        ]),
      ),
      Story.query(GetProjectReads, { spaceId: ana, projectId: shop }, (result) =>
        expectEqual(spansOf(result), [
          {
            sourceId: chat,
            cursor: "2026-12-25T12:00:00.000Z",
            reads: [["2026-12-10T10:00:00.000Z", "2026-12-25T12:00:00.000Z"]],
          },
          {
            sourceId: shopChat,
            cursor: "2026-12-15T09:00:00.000Z",
            reads: [["2026-12-10T10:00:00.000Z", "2026-12-15T09:00:00.000Z"]],
          },
        ]),
      ),
    ),
  );

  it.effect("rejects a project that isn't in the space", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetProjectReads, ofWebsite),
      Story.rejected(new NoSuchProject({ projectId: website })),
    ),
  );

  it.effect("never shows another user's reads", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated, read(dec15, dec20)),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(GetProjectReads, ofWebsite),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

const iso = (time: DateTime.Utc) => DateTime.formatIso(time);

const spansOf = (result: ProjectReadsResult) =>
  result.sources.map(({ sourceId, cursor, reads }) => ({
    sourceId,
    cursor: cursor === null ? null : iso(cursor),
    reads: reads.map(({ from, to }) => [iso(from), iso(to)]),
  }));

function expectEqual(actual: unknown, expected: unknown): void {
  expect(actual).toEqual(expected);
}
