import { describe, expect, it } from "@effect/vitest";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { AgentApi } from "../src/agent-api.api.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import {
  encodeSessionHeader,
  HarnessSessionLookupLive,
  SessionHeader,
} from "../src/harness-session.middleware.ts";
import { noAttachmentFiles } from "../src/note/attachment-files.external.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { NoteitHandlers } from "../src/noteit.handlers.ts";
import { Noteit } from "../src/noteit.model.ts";
import { PeopleLookupLive } from "../src/people-lookup.middleware.ts";
import { RejectionRecorderLive } from "../src/rejection-recorder.ts";
import { Session } from "../src/session.middleware.ts";
import { SourceLookupLive } from "../src/source-lookup.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UploadCheckLive } from "../src/upload-check.middleware.ts";
import {
  relayedSource,
  relayedSourceKind,
  ana,
  anaInOpenCode,
  cites,
  website,
} from "./fixtures.ts";

const World = Layer.mergeAll(
  Layer.succeed(Session, (effect) => Effect.provideService(effect, CurrentActor, anaInOpenCode)),
  HarnessSessionLookupLive,
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  UploadCheckLive,
).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers)),
  Layer.provideMerge(Layer.mergeAll(memoryUploadStorage(), noAttachmentFiles)),
  Layer.provide(Domain.InMemory),
);

const homepage = TaskId.make("t-homepage");
const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };
const fromHarness = { harness: "opencode", sessionId: "<harness session id>" };
const inHarness = { headers: { [SessionHeader]: encodeSessionHeader(fromHarness) } };

const setUp = Effect.gen(function* () {
  const noteit = yield* AgentApi.clientInProcess.pipe(
    Effect.provideService(Domain.DefaultConsistency, "strong"),
  );
  yield* noteit.CreateSource({
    spaceId: ana,
    sourceId: relayedSource,
    name: "A phone call",
    kind: relayedSourceKind,
  });
  yield* noteit.CreateProject({ spaceId: ana, projectId: website, name: "Website", ...cites });
  return noteit;
});

describe("the harness session header", () => {
  it.live("logs a write that sends no session with the header's session", () =>
    Effect.gen(function* () {
      const noteit = yield* setUp;
      yield* noteit.CreateTask({ ...onHomepage, title: "Homepage", ...cites }, inHarness);

      const page = yield* noteit.TaskActivityLog(onHomepage);
      expect(page.entries.map((entry) => entry.session)).toEqual([fromHarness]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("logs a rejected write with the header's session", () =>
    Effect.gen(function* () {
      const noteit = yield* setUp;
      yield* noteit.CreateTask({ ...onHomepage, title: "Homepage", ...cites });
      yield* noteit.CompleteTask({ ...onHomepage, ...cites });
      yield* noteit.StartTask({ ...onHomepage, ...cites }, inHarness).pipe(Effect.flip);

      const page = yield* noteit.TaskActivityLog(onHomepage);
      expect(page.entries.at(-1)).toMatchObject({
        session: fromHarness,
        outcome: { _tag: "Rejected", command: "StartTask" },
      });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("is ignored when it isn't a session reference", () =>
    Effect.gen(function* () {
      const noteit = yield* setUp;
      yield* noteit.CreateTask(
        { ...onHomepage, title: "Homepage", ...cites },
        { headers: { [SessionHeader]: "not a session" } },
      );

      const page = yield* noteit.TaskActivityLog(onHomepage);
      expect(page.entries).toHaveLength(1);
      expect(page.entries[0]).not.toHaveProperty("session");
    }).pipe(Effect.scoped, Effect.provide(World)),
  );
});
