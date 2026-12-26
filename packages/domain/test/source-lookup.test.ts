import { describe, expect, it } from "@effect/vitest";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { AgentApi } from "../src/agent-api.api.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { noAttachmentFiles } from "../src/note/attachment-files.external.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { NoteitHandlers } from "../src/noteit.handlers.ts";
import { Noteit } from "../src/noteit.model.ts";
import { PeopleLookupLive } from "../src/people-lookup.middleware.ts";
import { RejectionRecorderLive } from "../src/rejection-recorder.ts";
import { Session } from "../src/session.middleware.ts";
import { SourceId } from "../src/source/source.id.ts";
import { HarnessSessionLookupLive } from "../src/harness-session.middleware.ts";
import { SourceLookupLive } from "../src/source-lookup.ts";
import { CreateTask } from "../src/task/create-task.command.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UploadCheckLive } from "../src/upload-check.middleware.ts";
import { ana, anaInClaudeCode, ben, benInClaudeCode, website } from "./fixtures.ts";

const actors = { anaInClaudeCode, benInClaudeCode };
const ActorName = "x-test-actor";
const as = (name: keyof typeof actors) => ({ headers: { [ActorName]: name } });

const World = Layer.mergeAll(
  Layer.succeed(Session, (effect, { headers }) =>
    Effect.provideService(
      effect,
      CurrentActor,
      headers[ActorName] === "benInClaudeCode" ? benInClaudeCode : anaInClaudeCode,
    ),
  ),
  PeopleLookupLive,
  RejectionRecorderLive,
  SourceLookupLive,
  HarnessSessionLookupLive,
  UploadCheckLive,
).pipe(
  Layer.provideMerge(Noteit.layer(NoteitHandlers)),
  Layer.provideMerge(Layer.mergeAll(memoryUploadStorage(), noAttachmentFiles)),
  Layer.provide(Domain.InMemory),
);

const session = SourceId.make("s-session");
const homepage = TaskId.make("t-homepage");
const onHomepage = { spaceId: ana, projectId: website, taskId: homepage };
const sessionKind = { _tag: "session", harness: "<harness>", sessionId: "<session id>" } as const;

describe("SourceLookup", () => {
  it.live("lets a write cite a source created just before it", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      const me = as("anaInClaudeCode");
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: session, name: "This session", kind: sessionKind },
        me,
      );
      yield* noteit.CreateProject(
        { spaceId: ana, projectId: website, name: "Website", source: { sourceId: session } },
        me,
      );
      yield* noteit.CreateTask(
        { ...onHomepage, title: "Homepage", source: { sourceId: session } },
        me,
      );

      const page = yield* noteit.TaskActivityLog(onHomepage, me);
      expect(page.entries.map((entry) => entry.source)).toEqual([
        { _tag: "Cited", sourceId: session, name: "This session", kind: sessionKind },
      ]);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("rejects a source that isn't in the space, and logs the rejected write", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      const me = as("anaInClaudeCode");
      const missing = SourceId.make("s-missing");
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: session, name: "This session", kind: sessionKind },
        me,
      );
      yield* noteit.CreateProject(
        { spaceId: ana, projectId: website, name: "Website", source: { sourceId: session } },
        me,
      );
      yield* noteit.CreateTask(
        { ...onHomepage, title: "Homepage", source: { sourceId: session } },
        me,
      );
      const refused = yield* noteit
        .StartTask({ ...onHomepage, source: { sourceId: missing } }, me)
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "NoSuchSource", sourceId: missing });

      const page = yield* noteit.TaskActivityLog(onHomepage, me);
      expect(page.entries.at(-1)).toMatchObject({
        source: { _tag: "Missing", sourceId: missing },
        outcome: { _tag: "Rejected", command: "StartTask", rejection: { _tag: "NoSuchSource" } },
      });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("rejects another user's source", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess.pipe(
        Effect.provideService(Domain.DefaultConsistency, "strong"),
      );
      const bens = SourceId.make("s-ben");
      yield* noteit.CreateSource(
        { spaceId: ben, sourceId: bens, name: "Ben's session", kind: sessionKind },
        as("benInClaudeCode"),
      );
      const refused = yield* noteit
        .CreateProject(
          { spaceId: ana, projectId: website, name: "Website", source: { sourceId: bens } },
          as("anaInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "NoSuchSource", sourceId: bens });

      const intoBensSpace = yield* noteit
        .CreateProject(
          { spaceId: ben, projectId: website, name: "Website", source: { sourceId: bens } },
          as("anaInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(intoBensSpace).toMatchObject({ _tag: "NoAccess", spaceId: ben });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );
});

describe("a write without a source", () => {
  it("is rejected", () => {
    const decode = Schema.decodeUnknownExit(Schema.toCodecJson(CreateTask));
    const write = { _tag: "CreateTask", ...onHomepage, title: "Homepage" };
    expect(decode(write)._tag).toBe("Failure");
    expect(decode({ ...write, source: { sourceId: session } })._tag).toBe("Success");
  });
});
