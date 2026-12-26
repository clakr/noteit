import { describe, expect, it } from "@effect/vitest";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { RejectedWrites } from "../src/activity/rejected-writes.aggregate.ts";
import { AgentApi } from "../src/agent-api.api.ts";
import { type Actor, CurrentActor } from "../src/current-actor.context.ts";
import { NoteitHandlers } from "../src/noteit.handlers.ts";
import { Noteit } from "../src/noteit.model.ts";
import { noAttachmentFiles } from "../src/note/attachment-files.external.ts";
import { NoteId } from "../src/note/note.id.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { UploadCheckLive } from "../src/upload-check.middleware.ts";
import { PeopleLookupLive } from "../src/people-lookup.middleware.ts";
import { RejectionRecorderLive } from "../src/rejection-recorder.ts";
import { HarnessSessionLookupLive } from "../src/harness-session.middleware.ts";
import { SourceLookupLive } from "../src/source-lookup.ts";
import { Session } from "../src/session.middleware.ts";
import { SourceId } from "../src/source/source.id.ts";
import { TaskId } from "../src/task/task.id.ts";
import {
  ana,
  anaInClaudeCode,
  anaInOpenCode,
  ben,
  benInClaudeCode,
  cites,
  relayedSource,
  relayedSourceKind,
  shop,
  website,
} from "./fixtures.ts";

const actors = { anaInClaudeCode, anaInOpenCode, benInClaudeCode };
const ActorName = "x-test-actor";
const actorsByName = new Map<string, Actor>(Object.entries(actors));
const as = (name: keyof typeof actors) => ({ headers: { [ActorName]: name } });

const Storage = Layer.mergeAll(memoryUploadStorage(), noAttachmentFiles);
const NoteitInMemory = Noteit.layer(NoteitHandlers).pipe(
  Layer.provide(Domain.InMemory),
  Layer.provideMerge(Storage),
);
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
).pipe(Layer.provideMerge(NoteitInMemory));

const RejectedWritesDown = Layer.effect(
  RejectedWrites,
  Effect.gen(function* () {
    const client = yield* RejectedWrites;
    return { ...client, send: () => Effect.die("rejected writes are down") };
  }),
);
const WorldWithoutRecording = Layer.mergeAll(
  Layer.succeed(Session, (effect) => Effect.provideService(effect, CurrentActor, anaInClaudeCode)),
  PeopleLookupLive,
  RejectionRecorderLive.pipe(Layer.provide(RejectedWritesDown)),
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(Layer.provideMerge(NoteitInMemory));

const homepage = TaskId.make("t-homepage");
const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };

describe("RejectionRecorder", () => {
  it.live("logs a rejected write with its actor, beside the writes that went through", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateTask(
        { ...cites, ...onHomepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      yield* noteit.StartTask({ ...onHomepage, ...cites }, as("anaInClaudeCode"));
      const rejected = yield* noteit
        .StartTask(
          { ...cites, ...onHomepage, reason: "Picking it up" },
          { ...as("anaInOpenCode"), commandId: "c-start-again" },
        )
        .pipe(Effect.flip);
      expect(rejected._tag).toBe("TaskNotOpen");

      const page = yield* noteit.TaskActivityLog(onHomepage, as("anaInClaudeCode"));
      expect(page.cursor).toBeNull();
      expect(page.entries).toMatchObject([
        { actor: anaInClaudeCode, outcome: { _tag: "Applied", event: { _tag: "TaskCreated" } } },
        { actor: anaInClaudeCode, outcome: { _tag: "Applied", event: { _tag: "TaskStarted" } } },
        {
          commandId: "c-start-again",
          actor: anaInOpenCode,
          reason: "Picking it up",
          outcome: {
            _tag: "Rejected",
            command: "StartTask",
            rejection: { _tag: "TaskNotOpen", taskId: homepage, status: "in progress" },
          },
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("logs a rejected write with the session of the agent source it cites", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      const agentSource = SourceId.make("s-agent");
      const citesAgent = { source: { sourceId: agentSource } };
      const agentSession = { harness: "<harness>", sessionId: "<agent session id>" };
      yield* noteit.CreateSource(
        {
          spaceId: ana,
          sourceId: agentSource,
          name: "Acting alone",
          kind: { _tag: "agent", ...agentSession },
        },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateProject(
        { ...citesAgent, spaceId: ana, projectId: website, name: "Website" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateTask(
        { ...citesAgent, ...onHomepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CompleteTask({ ...onHomepage, ...citesAgent }, as("anaInClaudeCode"));
      const rejected = yield* noteit
        .StopTask(
          { ...onHomepage, ...citesAgent, reason: "Started by mistake" },
          as("anaInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(rejected._tag).toBe("TaskIsCompleted");

      const page = yield* noteit.TaskActivityLog(onHomepage, as("anaInClaudeCode"));
      const logged = page.entries.at(-1);
      expect(logged?.outcome).toMatchObject({ _tag: "Rejected", command: "StopTask" });
      expect(logged?.session).toStrictEqual(agentSession);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("keeps another user's rejected attempt out of the task's log", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateTask(
        { ...cites, ...onHomepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      const refused = yield* noteit
        .StartTask({ ...onHomepage, ...cites }, as("benInClaudeCode"))
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "NoAccess", spaceId: ana, yourUserId: ben });

      const page = yield* noteit.TaskActivityLog(onHomepage, as("anaInClaudeCode"));
      expect(page.entries).toMatchObject([{ outcome: { _tag: "Applied" } }]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("logs a blocked start and its forced override, and the link on the blocker too", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      const me = as("anaInClaudeCode");
      const design = TaskId.make("t-design");
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        me,
      );
      yield* noteit.CreateTask({ ...cites, ...onHomepage, title: "Homepage" }, me);
      yield* noteit.CreateTask({ ...cites, ...onHomepage, taskId: design, title: "Design" }, me);
      yield* noteit.AddBlocker({ ...cites, ...onHomepage, blockerId: design }, me);
      const blocked = yield* noteit.StartTask({ ...onHomepage, ...cites }, me).pipe(Effect.flip);
      expect(blocked._tag).toBe("TaskIsBlocked");
      yield* noteit.StartTask(
        { ...cites, ...onHomepage, force: true, reason: "Design agreed on a call" },
        me,
      );

      const page = yield* noteit.TaskActivityLog(onHomepage, me);
      expect(page.entries.slice(2)).toMatchObject([
        {
          outcome: {
            _tag: "Rejected",
            command: "StartTask",
            rejection: { _tag: "TaskIsBlocked", taskId: homepage, openBlockers: [design] },
          },
        },
        {
          reason: "Design agreed on a call",
          outcome: {
            _tag: "Applied",
            event: { _tag: "TaskStarted", taskId: homepage, overrodeBlockers: [design] },
          },
        },
      ]);

      const blockerPage = yield* noteit.TaskActivityLog({ ...onHomepage, taskId: design }, me);
      expect(blockerPage.entries.map((entry) => entry.outcome)).toMatchObject([
        { _tag: "Applied", event: { _tag: "TaskCreated" } },
        {
          _tag: "Applied",
          event: { _tag: "BlockerAdded", taskId: homepage, blockerId: design },
          link: { relation: "blocks", taskId: homepage },
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("links tasks across projects through the Api, and logs a rejected link", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      const me = as("anaInClaudeCode");
      const checkout = TaskId.make("t-checkout");
      const onCheckout = { spaceId: ana, projectId: shop, taskId: checkout };
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        me,
      );
      yield* noteit.CreateProject({ ...cites, spaceId: ana, projectId: shop, name: "Shop" }, me);
      yield* noteit.CreateTask({ ...cites, ...onHomepage, title: "Homepage" }, me);
      yield* noteit.CreateTask({ ...cites, ...onCheckout, title: "Checkout" }, me);
      yield* noteit.AddRelatesTo(
        { ...cites, ...onHomepage, related: { projectId: shop, taskId: checkout } },
        me,
      );
      const shopOutline = yield* noteit.ProjectOutline({ spaceId: ana, projectId: shop }, me);
      expect(shopOutline.tasks[0]?.relatesTo).toEqual([{ projectId: website, taskId: homepage }]);

      const refused = yield* noteit
        .AddRelatesTo(
          { ...cites, ...onHomepage, related: { projectId: website, taskId: homepage } },
          me,
        )
        .pipe(Effect.flip);
      expect(refused._tag).toBe("RelatedToItself");
      const page = yield* noteit.TaskActivityLog(onHomepage, me);
      expect(page.entries.slice(1)).toMatchObject([
        { outcome: { _tag: "Applied", event: { _tag: "RelatesToAdded" } } },
        { outcome: { _tag: "Rejected", command: "AddRelatesTo" } },
      ]);

      const intruder = yield* noteit
        .AddRelatesTo(
          { ...cites, ...onHomepage, related: { projectId: shop, taskId: checkout } },
          as("benInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(intruder).toMatchObject({ _tag: "NoAccess", spaceId: ana, yourUserId: ben });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("logs a refused note replacement with its rejection", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      const me = as("anaInClaudeCode");
      const draft = NoteId.make("n-draft");
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        me,
      );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        me,
      );
      yield* noteit.CreateTask({ ...cites, ...onHomepage, title: "Homepage" }, me);
      yield* noteit.AddNote({ ...cites, ...onHomepage, noteId: draft, body: "Draft" }, me);
      const refused = yield* noteit
        .ReplaceNote({ ...cites, ...onHomepage, noteId: draft, replacedBy: draft }, me)
        .pipe(Effect.flip);
      expect(refused._tag).toBe("NoteReplacesItself");

      const page = yield* noteit.TaskActivityLog(onHomepage, me);
      expect(page.entries.at(-1)).toMatchObject({
        outcome: {
          _tag: "Rejected",
          command: "ReplaceNote",
          rejection: { _tag: "NoteReplacesItself", taskId: homepage, noteId: draft },
        },
      });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("still answers with the rejection when it can't be recorded", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      const refused = yield* noteit
        .StartTask({ ...onHomepage, ...cites }, as("anaInClaudeCode"))
        .pipe(Effect.flip);
      expect(refused._tag).toBe("NoSuchProject");
    }).pipe(Effect.scoped, Effect.provide(WorldWithoutRecording)),
  );
});
