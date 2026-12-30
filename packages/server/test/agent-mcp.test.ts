import * as Domain from "@alchemy.run/domain";
import * as DomainAi from "@alchemy.run/domain/Ai";
import { describe, expect, it } from "@effect/vitest";
import {
  Client,
  ProtocolError,
  ProtocolErrorCode,
  SERVER_INFO_META_KEY,
  StreamableHTTPClientTransport,
  type VersionNegotiationMode,
} from "@modelcontextprotocol/client";
import { AgentCalls } from "@noteit/domain/agent-api.api";
import { HttpStatus } from "@noteit/domain/http-status";
import type { Provenance } from "@noteit/domain/activity/provenance";
import { SessionReference } from "@noteit/domain/activity/session-reference";
import type { SourceKindInput } from "@noteit/domain/source/source-kind";
import type { Actor } from "@noteit/domain/current-actor.context";
import { guideVersion } from "@noteit/domain/guide/guide-pages.generated";
import { GuideIndex, GuidePages } from "@noteit/domain/guide/guide-text";
import { GuideTopics } from "@noteit/domain/guide/guide-topic";
import { Noteit, NoteitHandlers } from "@noteit/domain/noteit.model";
import { noAttachmentFiles } from "@noteit/domain/note/attachment-files.external";
import { memoryUploadStorage, UploadStorage } from "@noteit/domain/note/upload-storage";
import { PeopleLookupLive } from "@noteit/domain/people-lookup.middleware";
import { RejectionRecorderLive } from "@noteit/domain/rejection-recorder";
import {
  encodeSessionHeader,
  HarnessSessionLookupLive,
  SessionHeader,
} from "@noteit/domain/harness-session.middleware";
import { SourceLookupLive } from "@noteit/domain/source-lookup";
import { UploadCheckLive } from "@noteit/domain/upload-check.middleware";
import { UserId } from "@noteit/domain/user/user.id";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";
import { ActorHeader, encodeActor } from "../src/actor-header.ts";
import { AgentMcpEndpoint, McpInstructions, McpPath } from "../src/agent-mcp.ts";
import { LegacyProtocolVersion } from "../src/legacy-mcp.ts";
import { SessionLive } from "../src/session.ts";
import { planted, sessionSource, task1, website } from "./fixtures.ts";

const worldWith = (uploads: Layer.Layer<UploadStorage>) =>
  Layer.mergeAll(
    SessionLive,
    PeopleLookupLive,
    RejectionRecorderLive,
    SourceLookupLive,
    HarnessSessionLookupLive,
    UploadCheckLive,
  ).pipe(
    Layer.provideMerge(Noteit.layer(NoteitHandlers)),
    Layer.provideMerge(Layer.mergeAll(uploads, noAttachmentFiles)),
    Layer.provide(Domain.InMemory),
  );
const World = worldWith(memoryUploadStorage());

const ModernProtocolVersion = "2026-07-28";
const Endpoint = new URL(McpPath, "http://localhost");

const ana = UserId.make("u-ana");
const ben = UserId.make("u-ben");
const anaInAgent: Actor = { userId: ana, client: { id: "c-agent", name: "Agent" } };
const benInAgent: Actor = { userId: ben, client: { id: "c-other", name: "Other agent" } };
const at = { spaceId: ana, projectId: website };
const source = { sourceId: sessionSource };

const protocols = {
  legacy: "legacy",
  modern: { pin: ModernProtocolVersion },
} satisfies Record<string, VersionNegotiationMode>;

type Call = readonly [call: string, operation: "send" | "ask", args: Record<string, unknown>];

const scenario: ReadonlyArray<Call> = [
  ["WhoAmI", "ask", { input: {} }],
  [
    "CreateSource",
    "send",
    {
      input: {
        spaceId: ana,
        sourceId: source.sourceId,
        name: "This session",
        kind: { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
      },
    },
  ],
  ["CreateProject", "send", { input: { ...at, name: "Website", source } }],
  [
    "CreateTask",
    "send",
    {
      input: { ...at, taskId: task1, title: "Homepage", source },
      commandId: "c-create-task",
      consistency: "strong",
    },
  ],
  ["ProjectOutline", "ask", { input: at }],
  ["SetTaskPriority", "send", { input: { ...at, taskId: task1, level: "high", source } }],
];

const isEmpty = (value: unknown) => Predicate.isObject(value) && Object.keys(value).length === 0;
const decodeJson = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown));

// 2026-07-28 puts the server info in every result's `_meta`; 2025-11-25 sends it once, in
// the `initialize` reply.
const comparable = (result: unknown): unknown =>
  JSON.parse(JSON.stringify(result), (key, value) =>
    key === "at" || key === "createdAt"
      ? `<${key}>`
      : key === "text"
        ? Option.match(decodeJson(value), { onNone: () => value, onSome: comparable })
        : key === SERVER_INFO_META_KEY || (key === "_meta" && isEmpty(value))
          ? undefined
          : value,
  );

const connect = (
  protocol: VersionNegotiationMode,
  actor: Actor | null,
  session?: SessionReference,
) =>
  Effect.gen(function* () {
    const endpoint = yield* AgentMcpEndpoint;
    const run = Effect.runPromiseWith(yield* Effect.context<never>());
    const transport = new StreamableHTTPClientTransport(Endpoint, {
      fetch: (input, init) => {
        const request = new Request(input, init);
        if (actor !== null) request.headers.set(ActorHeader, encodeActor(actor));
        if (session !== undefined) request.headers.set(SessionHeader, encodeSessionHeader(session));
        request.headers.set("host", Endpoint.host);
        return run(Effect.scoped(endpoint(request)));
      },
    });
    const client = new Client(
      { name: "contract-test", version: "0.0.0" },
      { versionNegotiation: { mode: protocol } },
    );
    yield* Effect.acquireRelease(
      Effect.promise(() => client.connect(transport)),
      () => Effect.promise(() => client.close()),
    );
    return client;
  });

const callAll = (client: Client, calls: ReadonlyArray<Call>) =>
  Effect.forEach(calls, ([name, operation, args]) =>
    Effect.promise(() =>
      client.callTool({
        name: DomainAi.toolName({ api: "AgentApi", name, operation }),
        arguments: args,
      }),
    ).pipe(Effect.map(comparable)),
  );

const Reply = Schema.Struct({
  isError: Schema.Boolean,
  content: Schema.Tuple([Schema.Struct({ text: Schema.Record(Schema.String, Schema.Unknown) })]),
  structuredContent: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
});
const OutputSchema = Schema.Struct({
  properties: Schema.Record(Schema.String, Schema.Unknown),
  required: Schema.Array(Schema.String),
});
const firstField = (record: Readonly<Record<string, unknown>>) => Object.entries(record)[0];

const descriptionsIn = (
  schema: unknown,
  path = "",
): ReadonlyArray<{ readonly path: string; readonly description: string }> => {
  if (!Predicate.isObject(schema)) return [];
  const own =
    "description" in schema && typeof schema.description === "string" && path !== ""
      ? [{ path, description: schema.description }]
      : [];
  const nested = Object.entries(schema).flatMap(([key, value]) => {
    if (key === "properties" && Predicate.isObject(value))
      return Object.entries(value).flatMap(([field, child]) =>
        descriptionsIn(child, path === "" ? field : `${path}.${field}`),
      );
    if (Array.isArray(value)) return value.flatMap((child) => descriptionsIn(child, path));
    if (key === "items" || key === "additionalProperties") return descriptionsIn(value, path);
    return [];
  });
  return [...own, ...nested];
};

const inFreshWorld = <A, E>(
  effect: Effect.Effect<A, E, Layer.Success<typeof World> | Scope.Scope>,
) => effect.pipe(Effect.scoped, Effect.provide(World));

describe("the MCP endpoint", () => {
  it.live(
    "answers a 2025-11-25 client on the legacy handler and a 2026-07-28 client on toMcp",
    () =>
      Effect.gen(function* () {
        const legacy = yield* inFreshWorld(
          Effect.map(connect(protocols.legacy, anaInAgent), (client) =>
            client.getNegotiatedProtocolVersion(),
          ),
        );
        const modern = yield* inFreshWorld(
          Effect.map(connect(protocols.modern, anaInAgent), (client) =>
            client.getNegotiatedProtocolVersion(),
          ),
        );
        expect(legacy).toBe(LegacyProtocolVersion);
        expect(modern).toBe(ModernProtocolVersion);
      }),
  );

  it.live("answers an initialize that carries no MCP-Protocol-Version header", () =>
    Effect.gen(function* () {
      const endpoint = yield* AgentMcpEndpoint;
      const initialize = new Request(Endpoint, {
        method: "POST",
        headers: {
          host: Endpoint.host,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          [ActorHeader]: encodeActor(anaInAgent),
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: LegacyProtocolVersion,
            capabilities: {},
            clientInfo: { name: "legacy-client", version: "1.0.0" },
          },
        }),
      });
      const response = yield* endpoint(initialize);
      const body = yield* Effect.promise(() => response.text());
      expect(response.status).toBe(HttpStatus.Ok);
      expect(body).toContain(`"protocolVersion":"${LegacyProtocolVersion}"`);
    }).pipe(Effect.scoped, Effect.provide(World)),
  );

  it.live("lists the same tools on both protocols, one per agent call", () =>
    Effect.gen(function* () {
      const list = (protocol: VersionNegotiationMode) =>
        inFreshWorld(
          connect(protocol, anaInAgent).pipe(
            Effect.flatMap((client) => Effect.promise(() => client.listTools())),
            Effect.map(({ tools }) => tools),
          ),
        );
      const legacy = yield* list(protocols.legacy);
      const modern = yield* list(protocols.modern);
      expect(legacy).toEqual(modern);
      expect(legacy).toHaveLength(AgentCalls.length);
      expect(
        legacy.find(({ name }) => name === "AgentApi_CreateProject_send")?.inputSchema,
      ).toMatchObject({
        type: "object",
        required: ["input"],
      });
    }),
  );

  it.live(
    "tells the agent to call Guide first, and answers Guide, the same on both protocols",
    () =>
      Effect.gen(function* () {
        const greet = (protocol: VersionNegotiationMode) =>
          inFreshWorld(
            Effect.gen(function* () {
              const client = yield* connect(protocol, anaInAgent);
              const [guide] = yield* callAll(client, [["Guide", "ask", { input: {} }]]);
              return { instructions: client.getInstructions(), guide };
            }),
          );
        const legacy = yield* greet(protocols.legacy);
        const modern = yield* greet(protocols.modern);
        expect(legacy).toEqual(modern);
        expect(legacy.instructions).toBe(McpInstructions);
        expect(McpInstructions).toContain(
          DomainAi.toolName({ api: "AgentApi", name: "Guide", operation: "ask" }),
        );
        expect(McpInstructions).toContain(`guideVersion is ${guideVersion}`);
        expect(McpInstructions).toContain(
          "If a reply shows a different one, read topic changes before your next write",
        );
        expect(McpInstructions).toContain("If you don't have one, read the guide");
        expect(McpInstructions).toContain("In scripts, always return guideVersion");
        expect(legacy.guide).toMatchObject({
          isError: false,
          content: [{ type: "text", text: { guide: GuideIndex } }],
        });
      }),
  );

  it.live(
    "puts the guide version first in every reply, reads, writes, rejections and Guide alike",
    () =>
      Effect.gen(function* () {
        const calls: ReadonlyArray<Call> = [...scenario, ["Guide", "ask", { input: {} }]];
        const versioned = ["guideVersion", guideVersion];
        for (const protocol of [protocols.legacy, protocols.modern]) {
          const results = yield* inFreshWorld(
            Effect.flatMap(connect(protocol, anaInAgent), (client) => callAll(client, calls)),
          );
          const replies = results.map((result) => {
            const { isError, content, structuredContent } = Schema.decodeUnknownSync(Reply)(result);
            return {
              isError,
              text: firstField(content[0].text),
              structured: structuredContent && firstField(structuredContent),
            };
          });
          expect(replies).toEqual(
            calls.map(([call]) =>
              call === "SetTaskPriority"
                ? { isError: true, text: versioned, structured: undefined }
                : { isError: false, text: versioned, structured: versioned },
            ),
          );
        }
      }),
  );

  it.live("declares the guide version first in every tool's reply, as a required string", () =>
    Effect.gen(function* () {
      const tools = yield* inFreshWorld(
        connect(protocols.modern, anaInAgent).pipe(
          Effect.flatMap((client) => Effect.promise(() => client.listTools())),
          Effect.map(({ tools }) => tools),
        ),
      );
      const declared = tools.map(({ name, outputSchema }) => {
        const { properties, required } = Schema.decodeUnknownSync(OutputSchema)(outputSchema);
        return { name, field: firstField(properties), required: required[0] };
      });
      expect(declared).toEqual(
        tools.map(({ name }) => ({
          name,
          field: [
            "guideVersion",
            { type: "string", description: expect.stringMatching(/^.{1,100}$/) },
          ],
          required: "guideVersion",
        })),
      );
    }),
  );

  it.live("answers an unexpected server error in plain text, without the guide version", () =>
    Effect.gen(function* () {
      const failingUploads = Layer.succeed(UploadStorage, {
        presignUpload: () => Effect.die("storage is down"),
        head: () => Effect.succeed(null),
        discard: () => Effect.void,
      });
      const upload = { attachmentId: task1, contentType: "image/png", size: 1024 };
      const calls: ReadonlyArray<Call> = [
        ...scenario.slice(0, 3),
        ["UploadUrl", "ask", { input: { projectId: website, ...upload } }],
      ];
      for (const protocol of [protocols.legacy, protocols.modern]) {
        const results = yield* Effect.flatMap(connect(protocol, anaInAgent), (client) =>
          callAll(client, calls),
        ).pipe(Effect.scoped, Effect.provide(worldWith(failingUploads)));
        expect(results.at(-1)).toMatchObject({
          isError: true,
          content: [{ type: "text", text: expect.stringMatching(/internal server error/) }],
        });
      }
    }),
  );

  it.live(
    "answers a guide topic, and refuses an unknown one naming the topics, on both protocols",
    () =>
      Effect.gen(function* () {
        const guideTool = DomainAi.toolName({ api: "AgentApi", name: "Guide", operation: "ask" });
        const ask = (protocol: VersionNegotiationMode) =>
          inFreshWorld(
            Effect.gen(function* () {
              const client = yield* connect(protocol, anaInAgent);
              const [page] = yield* callAll(client, [
                ["Guide", "ask", { input: { topic: "sources" } }],
              ]);
              const refusal = yield* Effect.promise(() =>
                client
                  .callTool({ name: guideTool, arguments: { input: { topic: "billing" } } })
                  .then(
                    (result) =>
                      result.content
                        .map((part) => (part.type === "text" ? part.text : ""))
                        .join(""),
                    (error: unknown) => (error instanceof ProtocolError ? error.message : ""),
                  ),
              );
              return { page, refusal };
            }),
          );
        for (const protocol of [protocols.legacy, protocols.modern]) {
          const { page, refusal } = yield* ask(protocol);
          expect(page).toMatchObject({
            isError: false,
            content: [{ type: "text", text: { guide: GuidePages.sources } }],
          });
          expect(refusal).toContain("Invalid parameters for tool 'AgentApi_Guide_ask'");
          expect(refusal).toContain(
            `Expected ${GuideTopics.map((topic) => `"${topic}"`).join(" | ")}`,
          );
        }
      }),
  );

  it.live("keeps every input field description within 100 characters", () =>
    Effect.gen(function* () {
      const tools = yield* inFreshWorld(
        connect(protocols.modern, anaInAgent).pipe(
          Effect.flatMap((client) => Effect.promise(() => client.listTools())),
          Effect.map(({ tools }) => tools),
        ),
      );
      const long = tools.flatMap(({ name, inputSchema }) =>
        descriptionsIn(inputSchema)
          .filter(({ description }) => description.length > 100)
          .map(({ path, description }) => `${name} ${path}: ${description.length}`),
      );
      expect(long).toEqual([]);
    }),
  );

  it.live("leaves optional to the schema's required list, never to a description", () =>
    Effect.gen(function* () {
      const tools = yield* inFreshWorld(
        connect(protocols.modern, anaInAgent).pipe(
          Effect.flatMap((client) => Effect.promise(() => client.listTools())),
          Effect.map(({ tools }) => tools),
        ),
      );
      const optional = tools.flatMap(({ name, inputSchema }) =>
        descriptionsIn(inputSchema)
          .filter(({ description }) => description.startsWith("Optional"))
          .map(({ path }) => `${name} ${path}`),
      );
      expect(optional).toEqual([]);
    }),
  );

  it.live("describes the source a write cites, and its from and to", () =>
    Effect.gen(function* () {
      const tools = yield* inFreshWorld(
        connect(protocols.modern, anaInAgent).pipe(
          Effect.flatMap((client) => Effect.promise(() => client.listTools())),
          Effect.map(({ tools }) => tools),
        ),
      );
      const createTask = tools.find(({ name }) => name === "AgentApi_CreateTask_send");
      const described = descriptionsIn(createTask?.inputSchema).map(({ path }) => path);
      expect(described).toEqual(
        expect.arrayContaining(["input.source", "input.source.from", "input.source.to"]),
      );
    }),
  );

  it.live("describes the day fields, which are checked strings", () =>
    Effect.gen(function* () {
      const tools = yield* inFreshWorld(
        connect(protocols.modern, anaInAgent).pipe(
          Effect.flatMap((client) => Effect.promise(() => client.listTools())),
          Effect.map(({ tools }) => tools),
        ),
      );
      const described = tools.flatMap(({ name, inputSchema }) =>
        descriptionsIn(inputSchema).map(
          ({ path, description }) => `${name} ${path}: ${description}`,
        ),
      );
      expect(described).toEqual(
        expect.arrayContaining([
          "AgentApi_CompleteTask_send input.revisitOn: The day to check the task again, as YYYY-MM-DD. RevisitsDue lists it then; nothing reminds anyone.",
          "AgentApi_AddWaitingOn_send input.followUpOn: A day as YYYY-MM-DD, such as 2027-06-01.",
          "AgentApi_RevisitsDue_ask input.on: Today, as YYYY-MM-DD in the user's timezone.",
          "AgentApi_CreateSource_send input.kind.date: The day of the meeting, as YYYY-MM-DD.",
          "AgentApi_CreateSource_send input.kind.date: The day the owner relayed it, as YYYY-MM-DD.",
          "AgentApi_ChangeSourceKind_send input.kind.date: The day of the meeting, as YYYY-MM-DD.",
          "AgentApi_ChangeSourceKind_send input.kind.date: The day the owner relayed it, as YYYY-MM-DD.",
        ]),
      );
    }),
  );

  it.live("keeps advice for calling out of replies", () =>
    Effect.gen(function* () {
      const tools = yield* inFreshWorld(
        connect(protocols.modern, anaInAgent).pipe(
          Effect.flatMap((client) => Effect.promise(() => client.listTools())),
          Effect.map(({ tools }) => tools),
        ),
      );
      const inputOf = (tool: string, path: string) =>
        descriptionsIn(tools.find(({ name }) => name === tool)?.inputSchema)
          .filter((described) => described.path === path)
          .map(({ description }) => description);
      const inputOnly = new Set([
        ...inputOf("AgentApi_LogRead_send", "input.from"),
        ...inputOf("AgentApi_LogRead_send", "input.to"),
        ...inputOf("AgentApi_CreateTask_send", "input.source.from"),
        ...inputOf("AgentApi_CreateTask_send", "input.source.to"),
        ...inputOf("AgentApi_CreateSource_send", "input.kind.date"),
      ]);
      const inReplies = tools.flatMap(({ name, outputSchema }) =>
        descriptionsIn(outputSchema)
          .filter(
            ({ description }) =>
              inputOnly.has(description) || /read topic|read the guide/.test(description),
          )
          .map(({ path, description }) => `${name} ${path}: ${description}`),
      );
      expect({ inputOnly: inputOnly.size, inReplies }).toEqual({ inputOnly: 6, inReplies: [] });
    }),
  );

  describe("fills a write's session", () => {
    const fromHeader = { harness: "opencode", sessionId: "<header session id>" };
    const sent = {
      harness: "<harness>",
      sessionId: "<sent session id>",
      parentSessionId: "<parent session id>",
    };
    const OneEntryLog = Schema.Struct({
      content: Schema.Tuple([
        Schema.Struct({
          text: Schema.Struct({
            entries: Schema.Tuple([
              Schema.Struct({ session: Schema.optionalKey(SessionReference) }),
            ]),
          }),
        }),
      ]),
    });
    const sessionLoggedIn = (log: unknown) => {
      const {
        content: [
          {
            text: {
              entries: [entry],
            },
          },
        ],
      } = Schema.decodeUnknownSync(OneEntryLog)(log);
      return entry.session;
    };
    const loggedSession = (
      kind: typeof SourceKindInput.Type,
      write: Omit<Provenance, "source"> = {},
      header?: SessionReference,
    ) =>
      inFreshWorld(
        Effect.gen(function* () {
          const client = yield* connect(protocols.modern, anaInAgent, header);
          const results = yield* callAll(client, [
            [
              "CreateSource",
              "send",
              { input: { spaceId: ana, sourceId: source.sourceId, name: "Cited", kind } },
            ],
            ["CreateProject", "send", { input: { ...at, name: "Website", source } }],
            [
              "CreateTask",
              "send",
              {
                input: { ...at, taskId: task1, title: "Homepage", source, ...write },
                consistency: "strong",
              },
            ],
            ["TaskActivityLog", "ask", { input: { ...at, taskId: task1 } }],
          ]);
          return results.at(-1);
        }),
      ).pipe(Effect.map(sessionLoggedIn));

    it.live("from a cited session source, without its parent", () =>
      Effect.gen(function* () {
        const session = yield* loggedSession({
          _tag: "session",
          harness: "<harness>",
          sessionId: "<session id>",
        });
        expect(session).toStrictEqual({ harness: "<harness>", sessionId: "<session id>" });
      }),
    );

    it.live("from a cited agent source", () =>
      Effect.gen(function* () {
        const session = yield* loggedSession({
          _tag: "agent",
          harness: "<harness>",
          sessionId: "<agent session id>",
        });
        expect(session).toStrictEqual({ harness: "<harness>", sessionId: "<agent session id>" });
      }),
    );

    it.live("with nothing when the cited source is a whatsapp chat", () =>
      Effect.gen(function* () {
        expect(yield* loggedSession({ _tag: "whatsapp" })).toBeUndefined();
      }),
    );

    it.live("never over the session the write sends", () =>
      Effect.gen(function* () {
        const session = yield* loggedSession(
          { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
          { session: sent },
          fromHeader,
        );
        expect(session).toStrictEqual(sent);
      }),
    );

    it.live("from the session header before the cited source", () =>
      Effect.gen(function* () {
        const session = yield* loggedSession(
          { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
          {},
          fromHeader,
        );
        expect(session).toStrictEqual(fromHeader);
      }),
    );
  });

  it.live("refuses a call to an unknown tool with the same error on both protocols", () =>
    Effect.gen(function* () {
      const refuse = (protocol: VersionNegotiationMode) =>
        inFreshWorld(
          connect(protocol, anaInAgent).pipe(
            Effect.flatMap((client) =>
              Effect.promise(() =>
                client.callTool({ name: "AgentApi_NoSuchCall_send", arguments: {} }).then(
                  () => null,
                  (error: unknown) =>
                    error instanceof ProtocolError
                      ? { code: error.code, message: error.message }
                      : null,
                ),
              ),
            ),
          ),
        );
      const legacy = yield* refuse(protocols.legacy);
      const modern = yield* refuse(protocols.modern);
      expect(legacy).toEqual(modern);
      expect(legacy).toMatchObject({ code: ProtocolErrorCode.InvalidParams });
    }),
  );

  it.live(
    "answers the same calls with the same results on both protocols, rejections included",
    () =>
      Effect.gen(function* () {
        const play = (protocol: VersionNegotiationMode) =>
          inFreshWorld(
            Effect.gen(function* () {
              const asAna = yield* callAll(yield* connect(protocol, anaInAgent), scenario);
              const asBen = yield* callAll(yield* connect(protocol, benInAgent), [
                [
                  "CreateProject",
                  "send",
                  { input: { ...at, projectId: planted, name: "Planted", source } },
                ],
              ]);
              const anonymous = yield* callAll(yield* connect(protocol, null), [
                ["WhoAmI", "ask", { input: {} }],
              ]);
              return [...asAna, ...asBen, ...anonymous];
            }),
          );
        const legacy = yield* play(protocols.legacy);
        const modern = yield* play(protocols.modern);
        expect(legacy).toEqual(modern);
        const reply = (text: unknown) => ({ content: [{ type: "text", text }] });
        expect(legacy[0]).toMatchObject({ isError: false, ...reply(anaInAgent) });
        expect(legacy[4]).toMatchObject(
          reply({ tasks: [{ id: task1, title: "Homepage", createdAt: "<createdAt>" }] }),
        );
        expect(legacy[5]).toMatchObject({
          isError: true,
          ...reply({ _tag: "LevelNotInScale", level: "high" }),
        });
        expect(legacy[6]).toMatchObject({
          isError: true,
          ...reply({ _tag: "NoAccess", spaceId: ana, yourUserId: ben }),
        });
        expect(legacy[7]).toMatchObject({ isError: true, ...reply({ _tag: "Unauthorized" }) });
      }),
  );
});
