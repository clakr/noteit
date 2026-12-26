import { describe, expect, it } from "@effect/vitest";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { AgentApi } from "../src/agent-api.api.ts";
import { type Actor, CurrentActor } from "../src/current-actor.context.ts";
import { NoteitHandlers } from "../src/noteit.handlers.ts";
import { Noteit } from "../src/noteit.model.ts";
import { noAttachmentFiles } from "../src/note/attachment-files.external.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { UploadCheckLive } from "../src/upload-check.middleware.ts";
import { PersonId } from "../src/people/person.id.ts";
import { PeopleLookupLive } from "../src/people-lookup.middleware.ts";
import { RejectionRecorderLive } from "../src/rejection-recorder.ts";
import { HarnessSessionLookupLive } from "../src/harness-session.middleware.ts";
import { SourceLookupLive } from "../src/source-lookup.ts";
import { Session } from "../src/session.middleware.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  relayedSource,
  relayedSourceKind,
  ana,
  anaInClaudeCode,
  ben,
  benInClaudeCode,
  cites,
  website,
} from "./fixtures.ts";

const actors = { anaInClaudeCode, benInClaudeCode };
const ActorName = "x-test-actor";
const actorsByName = new Map<string, Actor>(Object.entries(actors));
const as = (name: keyof typeof actors) => ({ headers: { [ActorName]: name } });

const World = Layer.mergeAll(
  Layer.succeed(Session, (effect, { headers }) =>
    Effect.provideService(
      effect,
      CurrentActor,
      actorsByName.get(headers[ActorName] ?? "") ?? anaInClaudeCode,
    ),
  ),
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers).pipe(Layer.provide(Domain.InMemory))),
  Layer.provideMerge(Layer.mergeAll(memoryUploadStorage(), noAttachmentFiles)),
);

const carla = PersonId.make("pe-carla");
const eve = PersonId.make("pe-eve");
const homepage = TaskId.make("t-homepage");
const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };

describe("PeopleLookup", () => {
  it.live("checks person references against the user's own directory on the read side", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateSource(
        { spaceId: ben, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("benInClaudeCode"),
      );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateTask(
        { ...cites, ...onHomepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreatePerson(
        { ...cites, spaceId: ana, personId: carla, name: "Carla Diaz" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreatePerson(
        { ...cites, spaceId: ben, personId: eve, name: "Eve" },
        as("benInClaudeCode"),
      );

      yield* noteit.SetRequestedBy(
        { ...cites, ...onHomepage, requestedBy: [carla] },
        as("anaInClaudeCode"),
      );
      yield* noteit.AddWaitingOn(
        { ...cites, ...onHomepage, on: { _tag: "Person", personId: carla } },
        as("anaInClaudeCode"),
      );
      const bensPerson = yield* noteit
        .SetRequestedBy({ ...cites, ...onHomepage, requestedBy: [eve] }, as("anaInClaudeCode"))
        .pipe(Effect.flip);
      expect(bensPerson).toMatchObject({ _tag: "NoSuchPerson", personId: eve });
      const nobody = yield* noteit
        .AddWaitingOn(
          { ...cites, ...onHomepage, on: { _tag: "Person", personId: PersonId.make("pe-nobody") } },
          as("anaInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(nobody).toMatchObject({ _tag: "NoSuchPerson", personId: "pe-nobody" });

      const page = yield* noteit.TaskActivityLog(onHomepage, as("anaInClaudeCode"));
      expect(page.entries.map((entry) => entry.outcome)).toMatchObject([
        { _tag: "Applied", event: { _tag: "TaskCreated" } },
        { _tag: "Applied", event: { _tag: "RequestedBySet", requestedBy: [carla] } },
        { _tag: "Applied", event: { _tag: "WaitingOnAdded" } },
        {
          _tag: "Rejected",
          command: "SetRequestedBy",
          rejection: { _tag: "NoSuchPerson", personId: eve },
        },
        {
          _tag: "Rejected",
          command: "AddWaitingOn",
          rejection: { _tag: "NoSuchPerson", personId: "pe-nobody" },
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("answers a rejected person write, and keeps it in the actor's own space", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateSource(
        { spaceId: ben, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("benInClaudeCode"),
      );
      const refused = yield* noteit
        .CreatePerson(
          { ...cites, spaceId: ana, personId: carla, name: "Carla Diaz" },
          as("benInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "NoAccess", spaceId: ana, yourUserId: ben });
      expect(yield* noteit.ListPeople({ spaceId: ana }, as("anaInClaudeCode"))).toEqual({
        people: [],
      });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );
});
