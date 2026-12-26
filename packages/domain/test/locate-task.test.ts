import { describe, expect, it } from "@effect/vitest";
import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { AgentApi } from "../src/agent-api.api.ts";
import { type Actor, CurrentActor } from "../src/current-actor.context.ts";
import { HarnessSessionLookupLive } from "../src/harness-session.middleware.ts";
import { noAttachmentFiles } from "../src/note/attachment-files.external.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { Noteit, NoteitHandlers } from "../src/noteit.model.ts";
import { PeopleLookupLive } from "../src/people-lookup.middleware.ts";
import { Project } from "../src/project/project.aggregate.ts";
import { projectKey } from "../src/project/project.id.ts";
import { RejectionRecorderLive } from "../src/rejection-recorder.ts";
import { Session } from "../src/session.middleware.ts";
import { SourceLookupLive } from "../src/source-lookup.ts";
import { TaskCreated } from "../src/task/create-task.command.ts";
import { taskLocator } from "../src/task/locate-task.ts";
import { NoSuchTask } from "../src/task/no-such-task.rejection.ts";
import type { TaskId } from "../src/task/task.id.ts";
import { UploadCheckLive } from "../src/upload-check.middleware.ts";
import {
  ana,
  anaInClaudeCode,
  benInClaudeCode,
  cart,
  checkout,
  cites,
  homepage,
  missingTask,
  relayedSource,
  relayedSourceKind,
  shop,
  website,
  websiteCreated,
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

const locateAs = (actor: Actor, taskId: TaskId) =>
  Effect.flatMap(taskLocator, (findTaskLocation) => findTaskLocation(taskId)).pipe(
    Effect.provideService(CurrentActor, actor),
  );
const refusedAs = (actor: Actor, taskId: TaskId) => Effect.flip(locateAs(actor, taskId));

const created = (taskId: TaskId) =>
  new TaskCreated({
    ...cites,
    taskId,
    title: "Task",
    description: "",
    sectionId: null,
    parentId: null,
    actor: anaInClaudeCode,
  });

describe("task lookup", () => {
  it.effect("finds a task's space and project right after it is created", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateTask(
        { ...cites, spaceId: ana, projectId: website, taskId: homepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      expect(yield* locateAs(anaInClaudeCode, homepage)).toEqual({
        spaceId: ana,
        projectId: website,
      });
    }).pipe(Effect.provide(World)),
  );

  it.effect("answers another user's task exactly like a task that doesn't exist", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        as("anaInClaudeCode"),
      );
      yield* noteit.CreateTask(
        { ...cites, spaceId: ana, projectId: website, taskId: homepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      expect(yield* refusedAs(benInClaudeCode, homepage)).toEqual(
        new NoSuchTask({ taskId: homepage }),
      );
      expect(yield* refusedAs(anaInClaudeCode, missingTask)).toEqual(
        new NoSuchTask({ taskId: missingTask }),
      );
    }).pipe(Effect.provide(World)),
  );

  it.effect("refuses a task id the space already uses in another project", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      for (const projectId of [website, shop]) {
        yield* noteit.CreateProject(
          { ...cites, spaceId: ana, projectId, name: "Project" },
          as("anaInClaudeCode"),
        );
      }
      yield* noteit.CreateTask(
        { ...cites, spaceId: ana, projectId: website, taskId: homepage, title: "Homepage" },
        as("anaInClaudeCode"),
      );
      const refused = yield* noteit
        .CreateTask(
          { ...cites, spaceId: ana, projectId: shop, taskId: homepage, title: "Homepage" },
          as("anaInClaudeCode"),
        )
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "TaskAlreadyExists", taskId: homepage });
      expect(yield* locateAs(anaInClaudeCode, homepage)).toEqual({
        spaceId: ana,
        projectId: website,
      });
    }).pipe(Effect.provide(World)),
  );

  it.effect("indexes the tasks a project already has, and changes nothing the second time", () =>
    Effect.gen(function* () {
      const projects = yield* Project;
      yield* projects.import(
        projectKey(ana, shop),
        [websiteCreated, created(cart), created(checkout)],
        { commandId: "c-before-the-index" },
      );
      expect(yield* refusedAs(anaInClaudeCode, cart)).toEqual(new NoSuchTask({ taskId: cart }));
      const noteit = yield* AgentApi.clientInProcess;
      yield* noteit.CreateSource(
        { spaceId: ana, sourceId: relayedSource, name: "A phone call", kind: relayedSourceKind },
        as("anaInClaudeCode"),
      );
      const first = yield* noteit.IndexProjectTasks(
        { ...cites, spaceId: ana, projectId: shop },
        as("anaInClaudeCode"),
      );
      expect(yield* locateAs(anaInClaudeCode, cart)).toEqual({ spaceId: ana, projectId: shop });
      expect(yield* locateAs(anaInClaudeCode, checkout)).toEqual({ spaceId: ana, projectId: shop });
      const second = yield* noteit.IndexProjectTasks(
        { ...cites, spaceId: ana, projectId: shop },
        as("anaInClaudeCode"),
      );
      expect(first.commits).toContainEqual({ stream: `TaskIndex/${ana}`, version: 2 });
      expect(second).toEqual(first);
    }).pipe(Effect.provide(World)),
  );
});
