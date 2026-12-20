import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { CurrentActor } from "../src/current-actor.context.ts";
import { KnownPeople } from "../src/known-people.context.ts";
import { Noteit } from "../src/noteit.model.ts";
import * as Schema from "effect/Schema";
import { NoSuchPerson } from "../src/people/no-such-person.rejection.ts";
import { PersonId } from "../src/people/person.id.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import {
  CreateSource,
  SourceAlreadyExists,
  SourceCreated,
} from "../src/source/create-source.command.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { Project } from "../src/project/project.aggregate.ts";
import { projectKey } from "../src/project/project.id.ts";
import {
  LinkSourceToPerson,
  SourceLinkedToPerson,
} from "../src/source/link-source-to-person.command.ts";
import {
  LinkSourceToProject,
  SourceLinkedToProject,
} from "../src/source/link-source-to-project.command.ts";
import { GetSource } from "../src/source/get-source.query.ts";
import { ListSources } from "../src/source/list-sources.query.ts";
import { NoSuchSource } from "../src/source/no-such-source.rejection.ts";
import { ChangeSourceKind, SourceKindChanged } from "../src/source/change-source-kind.command.ts";
import {
  SourceNotLinkedToPerson,
  SourceUnlinkedFromPerson,
  UnlinkSourceFromPerson,
} from "../src/source/unlink-source-from-person.command.ts";
import {
  SourceNotLinkedToProject,
  SourceUnlinkedFromProject,
  UnlinkSourceFromProject,
} from "../src/source/unlink-source-from-project.command.ts";
import { Source } from "../src/source/source.aggregate.ts";
import { SourceId, sourceKey } from "../src/source/source.id.ts";
import { SourceKind } from "../src/source/source-kind.ts";
import {
  ana,
  anaInClaudeCode,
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
const bensChat = Source.ref(sourceKey(ben, chat));
const carla = PersonId.make("pe-carla");

describe("CreateSource", () => {
  it.effect("adds a source to the user's space, linked to its projects and people", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, [carla]),
      Story.when(
        new CreateSource({
          spaceId: ana,
          sourceId: chat,
          name: "Website team chat",
          kind: { _tag: "whatsapp" },
          projectIds: [website],
          personIds: [carla],
        }),
      ),
      Story.then(
        anasChat,
        new SourceCreated({
          name: "Website team chat",
          kind: { _tag: "whatsapp" },
          projectIds: [website],
          personIds: [carla],
          actor,
        }),
      ),
    ),
  );

  it.effect("rejects a sourceId already in the space", () =>
    story(
      Story.given(
        anasChat,
        new SourceCreated({
          name: "Website team chat",
          kind: { _tag: "whatsapp" },
          projectIds: [],
          personIds: [],
          actor,
        }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(
        new CreateSource({
          spaceId: ana,
          sourceId: chat,
          name: "Another chat",
          kind: { _tag: "whatsapp" },
        }),
      ),
      Story.rejected(new SourceAlreadyExists({ sourceId: chat })),
    ),
  );

  it.effect("rejects a project that isn't in the space", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(
        new CreateSource({
          spaceId: ana,
          sourceId: chat,
          name: "Chat",
          kind: { _tag: "whatsapp" },
          projectIds: [website, shop],
        }),
      ),
      Story.rejected(new NoSuchProject({ projectId: shop })),
      Story.then(anasChat),
    ),
  );

  it.effect("rejects a person who isn't in the directory", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(
        new CreateSource({
          spaceId: ana,
          sourceId: chat,
          name: "Chat",
          kind: { _tag: "whatsapp" },
          personIds: [carla],
        }),
      ),
      Story.rejected(new NoSuchPerson({ personId: carla })),
      Story.then(anasChat),
    ),
  );

  it.effect("keeps one user out of another user's space", () =>
    story(
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(
        new CreateSource({
          spaceId: ana,
          sourceId: chat,
          name: "Chat",
          kind: { _tag: "whatsapp" },
        }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasChat),
      Story.then(bensChat),
    ),
  );
});

const chatCreated = new SourceCreated({
  name: "Website team chat",
  kind: { _tag: "whatsapp" },
  projectIds: [],
  personIds: [],
  actor,
});
const anasShop = Project.ref(projectKey(ana, shop));
const shopCreated = new ProjectCreated({ ...cites, name: "Shop", actor });
const dan = PersonId.make("pe-dan");
const ofChat = { spaceId: ana, sourceId: chat };

describe("linking a source to projects", () => {
  it.effect("links and unlinks a project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LinkSourceToProject({ ...ofChat, projectId: website, reason: "Same team" })),
      Story.when(new LinkSourceToProject({ ...ofChat, projectId: website })),
      Story.when(new UnlinkSourceFromProject({ ...ofChat, projectId: website })),
      Story.then(
        anasChat,
        new SourceLinkedToProject({ projectId: website, actor, reason: "Same team" }),
        new SourceUnlinkedFromProject({ projectId: website, actor }),
      ),
    ),
  );

  it.effect("rejects a project that isn't in the space", () =>
    story(
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LinkSourceToProject({ ...ofChat, projectId: website })),
      Story.rejected(new NoSuchProject({ projectId: website })),
    ),
  );

  it.effect("rejects unlinking a project the source isn't linked to", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasShop, shopCreated),
      Story.given(
        anasChat,
        new SourceCreated({ ...chatCreated, projectIds: [website], personIds: [] }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new UnlinkSourceFromProject({ ...ofChat, projectId: shop })),
      Story.rejected(
        new SourceNotLinkedToProject({ sourceId: chat, projectId: shop, projectIds: [website] }),
      ),
    ),
  );

  it.effect("rejects a source that isn't in the space", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new LinkSourceToProject({ ...ofChat, projectId: website })),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
      Story.when(new UnlinkSourceFromProject({ ...ofChat, projectId: website })),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
    ),
  );

  it.effect("keeps one user out of another user's source", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new LinkSourceToProject({ ...ofChat, projectId: website })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.when(new UnlinkSourceFromProject({ ...ofChat, projectId: website })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasChat),
    ),
  );
});

describe("linking a source to people", () => {
  it.effect("links and unlinks a person", () =>
    story(
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, [carla]),
      Story.when(new LinkSourceToPerson({ ...ofChat, personId: carla })),
      Story.when(new LinkSourceToPerson({ ...ofChat, personId: carla })),
      Story.when(new UnlinkSourceFromPerson({ ...ofChat, personId: carla })),
      Story.then(
        anasChat,
        new SourceLinkedToPerson({ personId: carla, actor }),
        new SourceUnlinkedFromPerson({ personId: carla, actor }),
      ),
    ),
  );

  it.effect("rejects a person who isn't in the directory", () =>
    story(
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, [carla]),
      Story.when(new LinkSourceToPerson({ ...ofChat, personId: dan })),
      Story.rejected(new NoSuchPerson({ personId: dan })),
    ),
  );

  it.effect("rejects unlinking a person the source isn't linked to", () =>
    story(
      Story.given(anasChat, new SourceCreated({ ...chatCreated, personIds: [carla] })),
      Story.provide(CurrentActor, actor),
      citing,
      Story.provide(KnownPeople, [carla, dan]),
      Story.when(new UnlinkSourceFromPerson({ ...ofChat, personId: dan })),
      Story.rejected(
        new SourceNotLinkedToPerson({ sourceId: chat, personId: dan, personIds: [carla] }),
      ),
    ),
  );

  it.effect("keeps one user out of another user's source", () =>
    story(
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.provide(KnownPeople, []),
      Story.when(new LinkSourceToPerson({ ...ofChat, personId: carla })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.when(new UnlinkSourceFromPerson({ ...ofChat, personId: carla })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasChat),
    ),
  );
});

const relayedCall = new SourceCreated({
  name: "Call about the launch",
  kind: { _tag: "relayed", date: "2027-06-01" },
  projectIds: [],
  personIds: [],
  actor,
});
const meeting: SourceKind = { _tag: "meeting", date: "2027-06-01" };

describe("ChangeSourceKind", () => {
  it.effect("reclassifies a source, keeping the kind it had", () =>
    story(
      Story.given(anasChat, relayedCall),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new ChangeSourceKind({ ...ofChat, kind: meeting, reason: "It was a meeting" })),
      Story.then(
        anasChat,
        new SourceKindChanged({
          kind: meeting,
          previousKind: { _tag: "relayed", date: "2027-06-01" },
          actor,
          reason: "It was a meeting",
        }),
      ),
    ),
  );

  it.effect("changes nothing when the source already has that kind", () =>
    story(
      Story.given(anasChat, relayedCall),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new ChangeSourceKind({ ...ofChat, kind: { _tag: "relayed", date: "2027-06-01" } }),
      ),
      Story.then(anasChat),
    ),
  );

  it.effect("rejects a source that isn't in the space", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(new ChangeSourceKind({ ...ofChat, kind: meeting })),
      Story.rejected(new NoSuchSource({ sourceId: chat })),
    ),
  );

  it.effect("keeps one user out of another user's source", () =>
    story(
      Story.given(anasChat, relayedCall),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new ChangeSourceKind({ ...ofChat, kind: meeting })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasChat),
    ),
  );
});

const call = SourceId.make("s-call");
const anasCall = Source.ref(sourceKey(ana, call));
const ofCall = { spaceId: ana, sourceId: call };

describe("ListSources", () => {
  it.effect("lists the user's sources, oldest first, with their kind and links", () =>
    story(
      Story.given(
        anasChat,
        new SourceCreated({ ...chatCreated, projectIds: [website] }),
        new SourceUnlinkedFromProject({ projectId: website, actor }),
      ),
      Story.given(
        anasCall,
        relayedCall,
        new SourceLinkedToPerson({ personId: carla, actor }),
        new SourceKindChanged({ kind: meeting, previousKind: relayedCall.kind, actor }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(ListSources, { spaceId: ana }, (result) =>
        expectEqual(result.sources, [
          {
            sourceId: chat,
            name: "Website team chat",
            kind: { _tag: "whatsapp" },
            projectIds: [],
            personIds: [],
          },
          {
            sourceId: call,
            name: "Call about the launch",
            kind: meeting,
            projectIds: [],
            personIds: [carla],
          },
        ]),
      ),
    ),
  );

  it.effect("never shows another user's sources", () =>
    story(
      Story.given(anasChat, chatCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ListSources, { spaceId: ana }),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.query(ListSources, { spaceId: ben }, (result) => expectEqual(result.sources, [])),
    ),
  );
});

describe("GetSource", () => {
  it.effect("answers a source with its links and every kind it has had", () =>
    story(
      Story.given(
        anasCall,
        new SourceCreated({ ...relayedCall, projectIds: [website] }),
        new SourceLinkedToPerson({ personId: carla, actor }),
        new SourceKindChanged({
          kind: meeting,
          previousKind: relayedCall.kind,
          actor,
          reason: "It was a meeting",
        }),
      ),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetSource, ofCall, (result) => {
        const { kindHistory, ...current } = result;
        expectEqual(current, {
          sourceId: call,
          name: "Call about the launch",
          kind: meeting,
          projectIds: [website],
          personIds: [carla],
        });
        expectEqual(
          kindHistory.map(({ at: _at, commandId: _commandId, ...entry }) => entry),
          [
            { kind: { _tag: "relayed", date: "2027-06-01" }, actor },
            { kind: meeting, actor, reason: "It was a meeting" },
          ],
        );
      }),
    ),
  );

  it.effect("rejects a source that isn't in the space", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(GetSource, ofCall),
      Story.rejected(new NoSuchSource({ sourceId: call })),
    ),
  );

  it.effect("never shows another user's source", () =>
    story(
      Story.given(anasCall, relayedCall),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(GetSource, ofCall),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("SourceKind", () => {
  const decodes = (kind: unknown) => Schema.is(SourceKind)(kind);

  it("takes each kind with its own fields", () => {
    expect(
      [
        { _tag: "whatsapp" },
        { _tag: "meeting", date: "2027-06-01" },
        { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
        { _tag: "agent", harness: "<harness>", sessionId: "<session id>" },
        { _tag: "relayed", date: "2027-06-01" },
      ].map(decodes),
    ).toEqual([true, true, true, true, true]);
  });

  it("refuses a kind without its fields, or with fields that don't hold", () => {
    expect(
      [
        { _tag: "meeting" },
        { _tag: "meeting", date: "2027-02-30" },
        { _tag: "session", harness: "<harness>" },
        { _tag: "agent", harness: "", sessionId: "<session id>" },
        { _tag: "relayed", date: "June 1" },
        { _tag: "phone_call" },
      ].map(decodes),
    ).toEqual([false, false, false, false, false, false]);
  });
});

function expectEqual(actual: unknown, expected: unknown): void {
  expect(actual).toEqual(expected);
}
