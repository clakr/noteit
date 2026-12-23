import { describe, expect, it } from "@effect/vitest";
import { AgentApi } from "@noteit/domain/agent-api.api";
import type { Actor } from "@noteit/domain/current-actor.context";
import { GuideIndex, GuidePages } from "@noteit/domain/guide/guide-text";
import { GuideTopics } from "@noteit/domain/guide/guide-topic";
import { ProjectId } from "@noteit/domain/project/project.id";
import { SignInApi } from "@noteit/domain/sign-in-api.api";
import { SourceId } from "@noteit/domain/source/source.id";
import { loginIdentityId } from "@noteit/domain/user/login-identity.id";
import { UserId } from "@noteit/domain/user/user.id";
import * as Effect from "effect/Effect";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import { ActorHeader, encodeActor } from "../src/actor-header.ts";
import { World } from "./noteit-in-memory.ts";

const ana = UserId.make("u-ana");
const ben = UserId.make("u-ben");
const anaInClaudeCode: Actor = {
  userId: ana,
  client: { id: "c-claude-code", name: "Claude Code" },
};
const benInOpenCode: Actor = { userId: ben, client: { id: "c-opencode", name: "OpenCode" } };
const as = (actor: Actor) => ({ headers: { [ActorHeader]: encodeActor(actor) } });
const session = SourceId.make("s-session");
const cites = { source: { sourceId: session } };
const sessionKind = { _tag: "session", harness: "<harness>", sessionId: "<session id>" } as const;

describe("AgentApi behind the session middleware", () => {
  it.live("tells an agent who it is signed in as", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      expect(yield* noteit.WhoAmI({}, as(anaInClaudeCode))).toEqual(anaInClaudeCode);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("tells an agent the profile copied when its user last signed in", () =>
    Effect.gen(function* () {
      const profile = {
        name: "Ana Diaz",
        handle: "ana",
        email: "ana@example.com",
        avatarUrl: "https://avatars.example/ana.png",
      };
      const signIn = yield* SignInApi.clientInProcess;
      yield* signIn.SignIn({
        loginIdentityId: loginIdentityId("github", "1001"),
        newUserId: ana,
        profile,
      });
      const noteit = yield* AgentApi.clientInProcess;
      expect(yield* noteit.WhoAmI({}, as(anaInClaudeCode))).toEqual({
        ...anaInClaudeCode,
        profile,
      });
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("gives a signed-in agent the guide, and no one else", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      expect(yield* noteit.Guide({}, as(anaInClaudeCode))).toEqual({ guide: GuideIndex });
      expect(yield* noteit.Guide({ topic: "sources" }, as(anaInClaudeCode))).toEqual({
        guide: GuidePages.sources,
      });
      expect((yield* noteit.Guide({}).pipe(Effect.flip))._tag).toBe("Unauthorized");
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("rejects a request with no actor", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      const refused = yield* noteit
        .CreateProject({
          ...cites,
          spaceId: ana,
          projectId: ProjectId.make("p-1"),
          name: "Website",
        })
        .pipe(Effect.flip);
      expect(refused._tag).toBe("Unauthorized");
      expect((yield* noteit.WhoAmI({}).pipe(Effect.flip))._tag).toBe("Unauthorized");
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("keeps one user out of another user's space", () =>
    Effect.gen(function* () {
      const noteit = yield* AgentApi.clientInProcess;
      const website = ProjectId.make("p-website");
      for (const [spaceId, actor] of [
        [ana, anaInClaudeCode],
        [ben, benInOpenCode],
      ] as const)
        yield* noteit.CreateSource(
          { spaceId, sourceId: session, name: "This session", kind: sessionKind },
          as(actor),
        );
      yield* noteit.CreateProject(
        { ...cites, spaceId: ana, projectId: website, name: "Website" },
        as(anaInClaudeCode),
      );
      const refused = yield* noteit
        .CreateProject(
          { ...cites, spaceId: ana, projectId: ProjectId.make("p-planted"), name: "Planted" },
          as(benInOpenCode),
        )
        .pipe(Effect.flip);
      expect(refused).toMatchObject({ _tag: "NoAccess", spaceId: ana, yourUserId: ben });
      const own = yield* noteit.CreateProject(
        { ...cites, spaceId: ben, projectId: website, name: "Ben's website" },
        as(benInOpenCode),
      );
      expect(own.stream).toBe(`Project/${ben}/${website}`);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );
});

describe("AgentApi over HTTP, as the CLI reaches it", () => {
  const whoAmI = (headers: ReadonlyArray<readonly [string, string]>) =>
    `${JSON.stringify({ _tag: "Request", id: "1", tag: "WhoAmI", payload: { input: {} }, headers })}\n`;

  const post = (body: string) =>
    Effect.gen(function* () {
      const { fetch } = yield* AgentApi;
      const request = new Request("http://localhost/rpc", {
        method: "POST",
        headers: {
          "content-type": "application/ndjson",
          [ActorHeader]: encodeActor(anaInClaudeCode),
        },
        body,
      });
      const response = yield* fetch.pipe(
        Effect.provideService(
          HttpServerRequest.HttpServerRequest,
          HttpServerRequest.fromWeb(request),
        ),
      );
      return yield* Effect.promise(() => HttpServerResponse.toWeb(response).text());
    });

  it.live("refuses an unknown guide topic, naming the topics there are", () =>
    Effect.gen(function* () {
      const refused = yield* post(
        `${JSON.stringify({ _tag: "Request", id: "1", tag: "Guide", payload: { input: { topic: "billing" } }, headers: [] })}\n`,
      );
      const topics = GuideTopics.map((topic) => `"${topic}"`).join(" | ");
      expect(refused).toContain(JSON.stringify(`Expected ${topics}`).slice(1, -1));
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("answers as the actor the OAuth layer set", () =>
    Effect.gen(function* () {
      expect(yield* post(whoAmI([]))).toContain(`"userId":"${ana}"`);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("refuses an actor forged in the RPC message's own headers", () =>
    Effect.gen(function* () {
      const forged = yield* post(whoAmI([[ActorHeader, encodeActor(benInOpenCode)]]));
      expect(forged).toContain("Unauthorized");
      expect(forged).not.toContain(ben);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );
});
