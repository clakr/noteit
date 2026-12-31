import * as Domain from "@alchemy.run/domain";
import * as DomainAi from "@alchemy.run/domain/Ai";
import { kebab } from "@alchemy.run/domain/Cli";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import { AgentApi, AgentCalls } from "@noteit/domain/agent-api.api";
import { GuideIndex, GuidePages } from "@noteit/domain/guide/guide-text";
import { GuideTopics } from "@noteit/domain/guide/guide-topic";
import { memoryUploadStorage } from "@noteit/domain/note/upload-storage";
import { AgentMcp } from "@noteit/server/agent-mcp";
import { McpProtocol, McpTest } from "effect/ai";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import { apiCommand } from "../src/api-command.ts";
import { actor, world } from "./world.ts";
import {
  attachment1,
  design,
  label1,
  note1,
  note2,
  person1,
  reference1,
  sessionSource,
  source1,
  source2,
  task1,
  task2,
  website,
} from "./fixtures.ts";

const at = { spaceId: actor.userId, projectId: website };
const ofWebsite = { projectId: website };

const World = world(memoryUploadStorage());

const queries: ReadonlyArray<string> = [
  "Guide",
  "WhoAmI",
  "ListProjects",
  "ProjectOutline",
  "UntriagedTasks",
  "TaskActivityLog",
  "ListPeople",
  "FindPeople",
  "WaitingByPerson",
  "RevisitsDue",
  "ReadyTasks",
  "BlockedTasks",
  "UploadUrl",
  "TaskNotes",
  "OpenFyis",
  "TaskContext",
  "ListSources",
  "GetSource",
  "GetProjectReads",
  "Day",
  "ActiveDays",
];

const session = { harness: "<harness>", sessionId: "<session id>" };

const read = { ...at, from: "2027-06-01T09:00:00Z", to: "2027-06-03T17:45:00Z" };

const sessionKind = { _tag: "session", harness: "<harness>", sessionId: "<session id>" };
const source = { sourceId: sessionSource };
const citedSession = {
  _tag: "Cited",
  sourceId: sessionSource,
  name: "This session",
  kind: sessionKind,
};

const scenario = [
  ["WhoAmI", { input: {} }],
  [
    "CreateSource",
    {
      input: {
        spaceId: actor.userId,
        sourceId: source.sourceId,
        name: "This session",
        kind: sessionKind,
      },
    },
  ],
  ["CreateProject", { input: { ...at, name: "Website", source } }],
  [
    "CreateTask",
    {
      input: { source, ...at, taskId: task1, title: "Homepage", reason: "<reason>", session },
      commandId: "c-create-task",
      consistency: "strong",
    },
  ],
  ["ProjectOutline", { input: ofWebsite }],
  ["UntriagedTasks", { input: ofWebsite }],
  ["TaskActivityLog", { input: { taskId: task1 }, take: 1 }],
  [
    "CreatePerson",
    {
      input: { source, spaceId: actor.userId, personId: person1, name: "Carla" },
      consistency: "strong",
    },
  ],
  ["FindPeople", { input: { name: "carl" } }],
  [
    "AddWaitingOn",
    {
      input: {
        source,
        ...at,
        taskId: task1,
        on: { _tag: "Person", personId: person1 },
        followUpOn: "2027-06-01",
      },
      commandId: "c-add-waiting-on",
    },
  ],
  ["WaitingByPerson", { input: {} }],
  [
    "UploadUrl",
    { input: { ...ofWebsite, attachmentId: attachment1, contentType: "image/png", size: 1024 } },
  ],
  [
    "AddNote",
    {
      input: { source, ...at, taskId: task1, noteId: note1, body: "Shipped the **hero**" },
      commandId: "c-add-note",
    },
  ],
  [
    "AddFyi",
    {
      input: { source, ...at, taskId: task1, noteId: note2, body: "Copy is final", to: [person1] },
      commandId: "c-add-fyi",
    },
  ],
  [
    "ReplaceNote",
    {
      input: { source, ...at, taskId: task1, noteId: note1, replacedBy: note2 },
      commandId: "c-replace-note",
    },
  ],
  ["TaskNotes", { input: { taskId: task1 } }],
  ["OpenFyis", { input: { personId: person1 } }],
  ["CreateTask", { input: { source, ...at, taskId: task2, title: "Launch" } }],
  [
    "AddBlocker",
    { input: { source, ...at, taskId: task2, blockerId: task1 }, commandId: "c-add-blocker" },
  ],
  [
    "AddRelatesTo",
    {
      input: { source, ...at, taskId: task2, related: { projectId: website, taskId: task1 } },
      commandId: "c-add-relates-to",
      consistency: "strong",
    },
  ],
  ["TaskContext", { input: { taskId: task1 } }],
  ["Guide", { input: {} }],
  [
    "CreateSource",
    {
      input: {
        spaceId: actor.userId,
        sourceId: source1,
        name: "Team chat",
        kind: { _tag: "whatsapp" },
        projectIds: [website],
        personIds: [person1],
      },
      commandId: "c-create-source",
    },
  ],
  [
    "ChangeSourceKind",
    {
      input: {
        source,
        spaceId: actor.userId,
        sourceId: source1,
        kind: { _tag: "meeting", date: "2027-06-01" },
        reason: "<reason>",
      },
      commandId: "c-change-source-kind",
      consistency: "strong",
    },
  ],
  ["ListSources", { input: {} }],
  ["GetSource", { input: { sourceId: source1 } }],
  ["LogRead", { input: { source, ...read, sourceId: source1 } }],
  [
    "CreateSource",
    {
      input: {
        spaceId: actor.userId,
        sourceId: source2,
        name: "Client chat",
        kind: { _tag: "whatsapp" },
        projectIds: [website],
      },
    },
  ],
  [
    "LogRead",
    {
      input: { source, ...read, sourceId: source2, reason: "<reason>" },
      commandId: "c-log-read",
      consistency: "strong",
    },
  ],
  ["GetProjectReads", { input: ofWebsite }],
  ["ReadyTasks", { input: ofWebsite }],
  ["BlockedTasks", { input: ofWebsite }],
  ["SetTaskPriority", { input: { source, ...at, taskId: task1, level: "high" } }],
] as const;

const withoutTimes = (json: string) =>
  JSON.parse(json, (key, value) =>
    ["at", "expiresAt", "addedAt", "createdAt"].includes(key) ? `<${key}>` : value,
  );

const withoutGuideVersion = (reply: Record<string, unknown>) =>
  Struct.omit(reply, ["guideVersion"]);

class FromEarlier {
  constructor(readonly argsOf: (earlier: ReadonlyArray<string>) => object) {}
}

type Calls = ReadonlyArray<readonly [call: string, args: object | FromEarlier]>;

const argsFor = (args: object | FromEarlier, earlier: ReadonlyArray<string>) =>
  args instanceof FromEarlier ? args.argsOf(earlier) : args;

const viaMcp = (calls: Calls) =>
  Effect.gen(function* () {
    const mcp = yield* McpTest.makeClient(AgentMcp, { protocols: [McpProtocol.v2026_07_28] });
    const tools = (yield* mcp.listTools({})).tools;
    const names = tools.map((tool) => tool.name);
    const out: Array<unknown> = [];
    const raw: Array<string> = [];
    for (const [call, args] of calls) {
      const operation = queries.includes(call) ? "ask" : "send";
      const result = yield* mcp.callTool({
        name: DomainAi.toolName({ api: "AgentApi", name: call, operation }),
        arguments: argsFor(args, raw),
      });
      const [content] = result.content;
      if (content?.type !== "text") return yield* Effect.die("Expected a text result.");
      raw.push(content.text);
      out.push(
        content.text.startsWith("Invalid")
          ? content.text
          : withoutGuideVersion(withoutTimes(content.text)),
      );
    }
    return { names, tools, out, raw };
  }).pipe(Effect.scoped, Effect.provide(World));

const viaCli = (calls: Calls) =>
  Effect.gen(function* () {
    const run = Command.runWith(apiCommand, { version: "0.0.0" });
    const out: Array<unknown> = [];
    const raw: Array<string> = [];
    const push = (text: string) => {
      raw.push(text);
      out.push(withoutTimes(text));
    };
    const capture = Effect.provideService(Console.Console, { ...console, log: push, error: push });
    for (const [call, args] of calls) {
      yield* run([kebab(call), "--json", JSON.stringify(argsFor(args, raw))]).pipe(
        capture,
        Effect.ignore,
      );
    }
    const names = apiCommand.subcommands.flatMap(({ commands }) => commands.map((c) => c.name));
    return { names, out, raw };
  }).pipe(
    Effect.provide(Domain.protocolInProcess(AgentApi)),
    Effect.provide(World),
    Effect.provide(NodeServices.layer),
  );

it.effect("MCP and the CLI expose the same calls and answer alike but for guideVersion", () =>
  Effect.gen(function* () {
    const mcp = yield* viaMcp(scenario);
    const cli = yield* viaCli(scenario);
    expect(mcp.names.toSorted()).toEqual(
      AgentCalls.map((name) =>
        DomainAi.toolName({
          api: "AgentApi",
          name,
          operation: queries.includes(name) ? "ask" : "send",
        }),
      ).toSorted(),
    );
    expect(cli.names.toSorted()).toEqual(AgentCalls.map(kebab).toSorted());
    expect(cli.out).toEqual(mcp.out);
    expect(mcp.out.at(-3)).toEqual({ tasks: [] });
    expect(mcp.out.at(-2)).toEqual({
      tasks: [
        {
          taskId: task2,
          title: "Launch",
          status: "open",
          sectionId: null,
          parentId: null,
          openBlockers: [{ taskId: task1, title: "Homepage", status: "open" }],
        },
      ],
    });
    expect(mcp.out.at(10)).toEqual({
      people: [
        {
          personId: person1,
          name: "Carla",
          tasks: [
            {
              projectId: website,
              taskId: task1,
              title: "Homepage",
              status: "open",
              parentId: null,
              followUpOn: "2027-06-01",
            },
          ],
          toAsk: [],
        },
      ],
    });
    expect(mcp.out.at(11)).toEqual({
      attachmentId: attachment1,
      url: `memory://pending/u-ana/${website}/${attachment1}?type=image%2Fpng&size=1024&expires=900`,
      method: "PUT",
      headers: { "content-type": "image/png", "content-length": "1024" },
      expiresAt: "<expiresAt>",
    });
    expect(mcp.out.at(15)).toEqual({
      notes: [
        {
          noteId: note1,
          body: "Shipped the **hero**",
          late: false,
          attachments: [],
          fyi: null,
          replacedBy: note2,
          addedAt: "<addedAt>",
          editedAt: null,
        },
        {
          noteId: note2,
          body: "Copy is final",
          late: false,
          attachments: [],
          fyi: { to: [person1], status: "open" },
          replacedBy: null,
          addedAt: "<addedAt>",
          editedAt: null,
        },
      ],
    });
    expect(mcp.out.at(16)).toEqual({
      personId: person1,
      name: "Carla",
      fyis: [
        {
          projectId: website,
          taskId: task1,
          taskTitle: "Homepage",
          taskStatus: "open",
          noteId: note2,
          body: "Copy is final",
          to: [person1],
          late: false,
          replacedBy: null,
        },
      ],
    });
    expect(mcp.out.at(6)).toEqual({
      entries: [
        {
          at: "<at>",
          commandId: "c-create-task",
          actor,
          reason: "<reason>",
          source: citedSession,
          session,
          outcome: {
            _tag: "Applied",
            event: {
              _tag: "TaskCreated",
              taskId: task1,
              title: "Homepage",
              description: "",
              sectionId: null,
              parentId: null,
            },
          },
        },
      ],
      cursor: null,
    });
    expect(mcp.out.at(20)).toMatchObject({
      project: { projectId: website, name: "Website" },
      task: { taskId: task1, title: "Homepage", status: "open", requestedBy: [], blocked: false },
      ancestors: [],
      subtree: [],
      siblings: [],
      relations: {
        blockedBy: [],
        blocks: [{ taskId: task2, title: "Launch", status: "open" }],
        followUpOf: [],
        followedUpBy: [],
        relatesTo: [{ projectId: website, taskId: task2, title: "Launch", status: "open" }],
        waitingOn: [{ on: { _tag: "Person", personId: person1 }, followUpOn: "2027-06-01" }],
      },
      notes: [
        { noteId: note1, replacedBy: note2 },
        { noteId: note2, replacedBy: null },
      ],
      openFyis: [{ noteId: note2 }],
      activity: { cursor: null },
    });
    expect(mcp.out.at(21)).toEqual({ guide: GuideIndex });
    const teamChat = {
      sourceId: source1,
      name: "Team chat",
      kind: { _tag: "meeting", date: "2027-06-01" },
      projectIds: [website],
      personIds: [person1],
    };
    expect(mcp.out.at(24)).toEqual({
      sources: [
        {
          sourceId: sessionSource,
          name: "This session",
          kind: sessionKind,
          projectIds: [],
          personIds: [],
        },
        teamChat,
      ],
    });
    expect(mcp.out.at(25)).toEqual({
      ...teamChat,
      kindHistory: [
        { at: "<at>", commandId: "c-create-source", kind: { _tag: "whatsapp" }, actor },
        {
          at: "<at>",
          commandId: "c-change-source-kind",
          kind: { _tag: "meeting", date: "2027-06-01" },
          actor,
          reason: "<reason>",
          source: citedSession,
          session,
        },
      ],
    });
    expect(mcp.out.at(26)).toEqual({
      _tag: "SourceKindHasNoReads",
      sourceId: source1,
      kind: { _tag: "meeting", date: "2027-06-01" },
    });
    expect(mcp.out.at(29)).toEqual({
      sources: [
        {
          sourceId: source1,
          name: "Team chat",
          kind: { _tag: "meeting", date: "2027-06-01" },
          cursor: null,
          reads: [],
        },
        {
          sourceId: source2,
          name: "Client chat",
          kind: { _tag: "whatsapp" },
          cursor: "2027-06-03T17:45:00.000Z",
          reads: [
            {
              from: "2027-06-01T09:00:00.000Z",
              to: "2027-06-03T17:45:00.000Z",
              at: "<at>",
              commandId: "c-log-read",
              actor,
              reason: "<reason>",
              source: citedSession,
              session,
            },
          ],
        },
      ],
    });
    expect(mcp.out.at(-1)).toEqual({
      _tag: "LevelNotInScale",
      level: "high",
      scale: ["p1", "p2", "p3"],
    });
  }),
);

const guideViaCli = (args: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const run = Command.runWith(apiCommand, { version: "0.0.0" });
    const out: Array<string> = [];
    const push = (text: string) => void out.push(text);
    const capture = Effect.provideService(Console.Console, { ...console, log: push, error: push });
    const exit = yield* run(["guide", ...args]).pipe(capture, Effect.exit);
    return { out, exit: String(exit) };
  }).pipe(
    Effect.provide(Domain.protocolInProcess(AgentApi)),
    Effect.provide(World),
    Effect.provide(NodeServices.layer),
  );

it.effect("the CLI answers a guide topic from --topic, and the index with no flags", () =>
  Effect.gen(function* () {
    const page = yield* guideViaCli(["--topic", "sources"]);
    expect(page.out.map((text) => JSON.parse(text))).toEqual([{ guide: GuidePages.sources }]);
    const index = yield* guideViaCli([]);
    expect(index.out.map((text) => JSON.parse(text))).toEqual([{ guide: GuideIndex }]);
  }),
);

it.effect("the CLI refuses an unknown guide topic, naming the topics there are", () =>
  Effect.gen(function* () {
    const flag = yield* guideViaCli(["--topic", "billing"]);
    const json = yield* guideViaCli(["--json", JSON.stringify({ input: { topic: "billing" } })]);
    const topics = GuideTopics.map((topic) => `"${topic}"`).join(" | ");
    expect(flag.out.join("\n")).toContain(
      `Invalid value for flag --topic: "billing". Expected: ${topics}`,
    );
    expect(json.exit).toContain(`Invalid input for guide: Expected ${topics}`);
  }),
);

const idWrites = (id: (uuid: string) => string) => {
  const at = { spaceId: actor.userId, projectId: id(website) };
  const source = { sourceId: id(sessionSource) };
  const onTask = { source, ...at, taskId: id(task1) };
  return [
    [
      "sourceId",
      "CreateSource",
      {
        spaceId: actor.userId,
        sourceId: id(sessionSource),
        name: "This session",
        kind: sessionKind,
      },
    ],
    ["projectId", "CreateProject", { source, ...at, name: "Website" }],
    ["sectionId", "CreateSection", { source, ...at, sectionId: id(design), name: "Design" }],
    ["taskId", "CreateTask", { ...onTask, title: "Homepage" }],
    [
      "personId",
      "CreatePerson",
      { source, spaceId: actor.userId, personId: id(person1), name: "Carla" },
    ],
    ["noteId", "AddNote", { ...onTask, noteId: id(note1), body: "Shipped" }],
    [
      "attachmentId",
      "DeleteAttachment",
      { ...onTask, noteId: id(note1), attachmentId: id(attachment1) },
    ],
    ["referenceId", "RemoveReference", { ...onTask, referenceId: id(reference1) }],
  ] as const;
};

const sendViaMcp = (writes: ReadonlyArray<readonly [kind: string, call: string, input: object]>) =>
  Effect.gen(function* () {
    const mcp = yield* McpTest.makeClient(AgentMcp, { protocols: [McpProtocol.v2026_07_28] });
    const out: Record<string, string> = {};
    for (const [kind, call, input] of writes) {
      const result = yield* mcp.callTool({
        name: DomainAi.toolName({ api: "AgentApi", name: call, operation: "send" }),
        arguments: { input },
      });
      const [content] = result.content;
      out[kind] = content?.type === "text" ? content.text : JSON.stringify(result);
    }
    return out;
  }).pipe(Effect.scoped, Effect.provide(World));

it.effect("refuses each kind of id that isn't a UUID, saying to send one", () =>
  Effect.gen(function* () {
    const out = yield* sendViaMcp(idWrites((uuid) => `not-a-uuid-${uuid.slice(0, 4)}`));
    expect(Object.keys(out)).toHaveLength(8);
    for (const [kind, text] of Object.entries(out)) {
      expect(text).toContain(`Send a UUID\n  at ["input"]["${kind}"]`);
    }
  }),
);

it.effect("accepts each kind of id as an uppercase UUID", () =>
  Effect.gen(function* () {
    const out = yield* sendViaMcp(idWrites((uuid) => uuid.toUpperCase()));
    expect(Object.values(out).map((text) => JSON.parse(text)._tag)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      "NoSuchAttachment",
      "NoSuchReference",
    ]);
  }),
);

it.effect("MCP and the CLI both say to send a UUID", () =>
  Effect.gen(function* () {
    const [, call, input] = idWrites((uuid) => (uuid === task1 ? "t-homepage" : uuid))[3];
    const mcp = yield* sendViaMcp([["taskId", call, input]]);
    const cli = yield* Command.runWith(apiCommand, { version: "0.0.0" })([
      kebab(call),
      "--json",
      JSON.stringify({ input }),
    ]).pipe(
      Effect.exit,
      Effect.map(String),
      Effect.provide(Domain.protocolInProcess(AgentApi)),
      Effect.provide(World),
      Effect.provide(NodeServices.layer),
    );
    const message = `Send a UUID\n  at ["input"]["taskId"]`;
    expect(mcp["taskId"]).toContain(message);
    expect(cli).toContain(message);
  }),
);

const taskReads: ReadonlyArray<string> = ["TaskNotes", "TaskContext", "TaskActivityLog"];
const reads = AgentApi.serves.flatMap((entry) =>
  "queryName" in entry && entry.queryName !== "Guide" && entry.queryName !== "WhoAmI"
    ? [entry.queryName]
    : [],
);
const flags = { spaceId: "--space-id", projectId: "--project-id" } as const;
const droppedFrom = (call: string) =>
  taskReads.includes(call) ? (["spaceId", "projectId"] as const) : (["spaceId"] as const);

const ToolInput = Schema.Struct({
  properties: Schema.Struct({
    input: Schema.Struct({
      properties: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
    }),
  }),
});

const helpOf = (call: string) =>
  Effect.gen(function* () {
    const out: Array<string> = [];
    const push = (text: string) => void out.push(text);
    const capture = Effect.provideService(Console.Console, { ...console, log: push, error: push });
    yield* Command.runWith(apiCommand, { version: "0.0.0" })([kebab(call), "--help"]).pipe(
      capture,
      Effect.ignore,
    );
    return out.join("\n");
  }).pipe(
    Effect.provide(Domain.protocolInProcess(AgentApi)),
    Effect.provide(World),
    Effect.provide(NodeServices.layer),
  );

it.effect("lists no spaceId on a read, and no projectId on a task read, over MCP or the CLI", () =>
  Effect.gen(function* () {
    const { tools } = yield* viaMcp([]);
    const inputFields = (call: string, operation: "ask" | "send") => {
      const name = DomainAi.toolName({ api: "AgentApi", name: call, operation });
      const tool = tools.find((candidate) => candidate.name === name);
      const schema = Schema.decodeUnknownSync(ToolInput)(tool?.inputSchema);
      return Object.keys(schema.properties.input.properties ?? {});
    };
    const listed = [];
    for (const call of reads) {
      const help = yield* helpOf(call);
      listed.push({
        call,
        mcp: droppedFrom(call).filter((field) => inputFields(call, "ask").includes(field)),
        cli: droppedFrom(call).filter((field) => new RegExp(`${flags[field]}\\b`).test(help)),
      });
    }
    expect(reads).toEqual(expect.arrayContaining([...taskReads, "ProjectOutline", "ListSources"]));
    expect(listed).toEqual(reads.map((call) => ({ call, mcp: [], cli: [] })));
    expect(inputFields("CreateTask", "send")).toEqual(
      expect.arrayContaining(["spaceId", "projectId"]),
    );
    expect(yield* helpOf("CreateTask")).toMatch(/--space-id\b/);
  }),
);

const setup = scenario.filter(([call]) => !queries.includes(call)).slice(0, 4);
const inSpace = { spaceId: actor.userId };
const oldReads = [
  ["TaskNotes", { ...at, taskId: task1 }],
  ["TaskContext", { ...at, taskId: task1 }],
  ["TaskActivityLog", { ...at, taskId: task1 }],
  ["ProjectOutline", at],
  ["ReadyTasks", at],
  ["BlockedTasks", at],
  ["UntriagedTasks", at],
  ["GetProjectReads", at],
  ["UploadUrl", { ...at, attachmentId: attachment1, contentType: "image/png", size: 1024 }],
  ["FindPeople", { ...inSpace, name: "carl" }],
  ["GetSource", { ...inSpace, sourceId: sessionSource }],
  ["RevisitsDue", { ...inSpace, on: "2027-06-01" }],
  ["WaitingByPerson", inSpace],
  ["OpenFyis", { ...inSpace, personId: person1 }],
] as const;
const withoutDropped = (call: string, input: object) =>
  Object.fromEntries(
    Object.entries(input).filter(([key]) => !droppedFrom(call).some((field) => field === key)),
  );

it.effect("still answers an old read that sends spaceId and projectId, as it answers without", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      ...oldReads.map(([call, input]) => [call, { input }] as const),
      ...oldReads.map(([call, input]) => [call, { input: withoutDropped(call, input) }] as const),
    ];
    const answers = (out: ReadonlyArray<unknown>) => ({
      old: out.slice(setup.length, setup.length + oldReads.length),
      current: out.slice(setup.length + oldReads.length),
    });
    const mcp = answers((yield* viaMcp(calls)).out);
    const cli = answers((yield* viaCli(calls)).out);
    expect(mcp.old).toEqual(mcp.current);
    expect(cli.current).toHaveLength(oldReads.length);
    expect(cli.old).toEqual(cli.current);
    expect(
      mcp.old.filter((answer) => typeof answer !== "object" || "_tag" in (answer ?? {})),
    ).toEqual([]);
  }),
);

const task1ShortId = "371232f6";
const digitsTask = "12345678-1234-4123-8123-123456789012";
const clashingTask = "371232f6-0000-4000-8000-000000000001";
const readsByTask = (taskId: string): Calls =>
  taskReads.map((call) => [call, { input: { taskId } }] as const);

const Receipt = Schema.fromJsonString(
  Schema.Struct({ stream: Schema.String, version: Schema.Int }),
);

it.effect("answers a task read by short id as by full id, alike over MCP and the CLI", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      ...readsByTask(task1),
      ...readsByTask(task1ShortId),
      ...readsByTask(task1ShortId.toUpperCase()),
    ];
    const mcp = (yield* viaMcp(calls)).out.slice(setup.length);
    const cli = (yield* viaCli(calls)).out.slice(setup.length);
    const byFullId = mcp.slice(0, taskReads.length);
    expect(byFullId).toMatchObject([
      { notes: [] },
      { task: { taskId: task1 } },
      { entries: [{ outcome: { event: { taskId: task1 } } }] },
    ]);
    expect(mcp).toEqual([...byFullId, ...byFullId, ...byFullId]);
    expect(cli).toEqual(mcp);
  }),
);

it.effect("answers NoSuchTask and ManyTasksMatch to a short id alike over MCP and the CLI", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      ["CreateTask", { input: { source, ...at, taskId: clashingTask, title: "Launch" } }],
      ...readsByTask("00000000"),
      ...readsByTask(task1ShortId),
    ];
    const mcp = (yield* viaMcp(calls)).out.slice(setup.length + 1);
    const cli = (yield* viaCli(calls)).out.slice(setup.length + 1);
    const noSuchTask = { _tag: "NoSuchTask", taskId: "00000000" };
    const manyTasksMatch = {
      _tag: "ManyTasksMatch",
      taskId: task1ShortId,
      tasks: [
        { taskId: clashingTask, title: "Launch" },
        { taskId: task1, title: "Homepage" },
      ],
    };
    expect(mcp).toEqual([
      ...taskReads.map(() => noSuchTask),
      ...taskReads.map(() => manyTasksMatch),
    ]);
    expect(cli).toEqual(mcp);
  }),
);

it.effect("rejects a loop of blockers and subtasks alike over MCP and the CLI", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      ["CreateTask", { input: { source, ...at, taskId: task2, title: "Hero", parentId: task1 } }],
      ["AddBlocker", { input: { source, ...at, taskId: task2, blockerId: task1 } }],
    ];
    const mcp = (yield* viaMcp(calls)).out.at(-1);
    const cli = (yield* viaCli(calls)).out.at(-1);
    expect(mcp).toEqual({
      _tag: "CompletionCycle",
      taskId: task2,
      cycle: [
        { taskId: task2, needs: "blocker" },
        { taskId: task1, needs: "subtask" },
      ],
    });
    expect(cli).toEqual(mcp);
  }),
);

it.effect("reads a strong write back by short id, waiting for that write's receipt", () =>
  Effect.gen(function* () {
    const written = setup.findIndex(([call]) => call === "CreateTask");
    const calls: Calls = [
      ...setup,
      ...taskReads.map(
        (call) =>
          [
            call,
            new FromEarlier((earlier) => ({
              input: { taskId: task1ShortId },
              atLeast: Schema.decodeUnknownSync(Receipt)(earlier[written]),
            })),
          ] as const,
      ),
    ];
    const answers = [
      { notes: [] },
      { task: { taskId: task1 }, activity: { entries: [{ commandId: "c-create-task" }] } },
      { entries: [{ commandId: "c-create-task" }] },
    ];
    expect((yield* viaMcp(calls)).out.slice(setup.length)).toMatchObject(answers);
    expect((yield* viaCli(calls)).out.slice(setup.length)).toMatchObject(answers);
  }),
);

const refusalsOf = (call: string, operation: "ask" | "send", input: object) =>
  Effect.gen(function* () {
    const mcp = yield* McpTest.makeClient(AgentMcp, { protocols: [McpProtocol.v2026_07_28] });
    const result = yield* mcp.callTool({
      name: DomainAi.toolName({ api: "AgentApi", name: call, operation }),
      arguments: { input },
    });
    const cli = yield* Command.runWith(apiCommand, { version: "0.0.0" })([
      kebab(call),
      "--json",
      JSON.stringify({ input }),
    ]).pipe(
      Effect.exit,
      Effect.map(String),
      Effect.provide(Domain.protocolInProcess(AgentApi)),
      Effect.provide(NodeServices.layer),
    );
    return [JSON.stringify(result.content), cli];
  }).pipe(Effect.scoped, Effect.provide(World));

it.effect(
  "refuses a task read by anything else, and a write by a short id, saying what to send",
  () =>
    Effect.gen(function* () {
      for (const call of taskReads) {
        for (const taskId of ["homepage", "371232f", `${task1ShortId}-85a3`]) {
          for (const refusal of yield* refusalsOf(call, "ask", { taskId })) {
            expect(refusal).toContain("Send a full task id or its first 8 characters");
            expect(refusal).not.toContain("Send a UUID");
          }
        }
      }
      const write = { source, ...at, taskId: task1ShortId };
      for (const refusal of yield* refusalsOf("StartTask", "send", write)) {
        expect(refusal).toContain("Send a UUID");
      }
    }),
);

it.effect("takes a short id made only of digits as a CLI flag", () =>
  Effect.gen(function* () {
    const out: Array<string> = [];
    const push = (text: string) => void out.push(text);
    const capture = Effect.provideService(Console.Console, { ...console, log: push, error: push });
    const run = Command.runWith(apiCommand, { version: "0.0.0" });
    const writes: Calls = [
      ...setup,
      ["CreateTask", { input: { source, ...at, taskId: digitsTask, title: "Launch" } }],
    ];
    for (const [call, args] of writes)
      yield* run([kebab(call), "--json", JSON.stringify(args)]).pipe(capture);
    yield* run(["task-context", "--task-id", "12345678"]).pipe(capture);
    expect(JSON.parse(out.at(-1) ?? "")).toMatchObject({ task: { taskId: digitsTask } });
  }).pipe(
    Effect.provide(Domain.protocolInProcess(AgentApi)),
    Effect.provide(World),
    Effect.provide(NodeServices.layer),
  ),
);

const ActivityPage = Schema.fromJsonString(
  Schema.Struct({ entries: Schema.Array(Schema.Struct({ at: Schema.DateTimeUtcFromString })) }),
);
const writtenOn = (earlier: ReadonlyArray<string>) =>
  Arr.findFirst(earlier, (text) =>
    Option.flatMap(Schema.decodeUnknownOption(ActivityPage)(text), (page) =>
      Arr.head(page.entries),
    ),
  ).pipe(
    Option.map(({ at }) => DateTime.formatIsoDateUtc(at)),
    Option.getOrElse(() => "<no write read back>"),
  );

it.effect(
  "answers a strong AddToAsk, and shows the person to ask in WaitingByPerson and TaskContext",
  () =>
    Effect.gen(function* () {
      const calls: Calls = [
        ...setup,
        [
          "AddToAsk",
          {
            input: { source, ...at, taskId: task1, personId: person1 },
            commandId: "c-add-to-ask",
            consistency: "strong",
          },
        ],
        ["WaitingByPerson", { input: {} }],
        ["TaskContext", { input: { taskId: task1 } }],
      ];
      const mcp = yield* viaMcp(calls);
      const cli = yield* viaCli(calls);
      expect(setup.map(([call]) => call)).toEqual([
        "CreateSource",
        "CreateProject",
        "CreateTask",
        "CreatePerson",
      ]);
      const [waiting, context] = mcp.out.slice(setup.length + 1);
      expect(waiting).toEqual({
        people: [
          {
            personId: person1,
            name: "Carla",
            tasks: [],
            toAsk: [
              {
                projectId: website,
                taskId: task1,
                title: "Homepage",
                status: "open",
                parentId: null,
              },
            ],
          },
        ],
      });
      expect(context).toMatchObject({ task: { toAsk: [person1] } });
      expect(cli.out).toEqual(mcp.out);
    }),
);

it.effect("defines a label, adds it to a task and finds the task by it alike over both", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      [
        "CreateLabel",
        {
          input: {
            source,
            ...at,
            labelId: label1,
            name: "ready-for-agent",
            description: "An agent may start it",
            group: "Triage",
          },
        },
      ],
      ["CreateTask", { input: { source, ...at, taskId: task2, title: "Launch" } }],
      ["AddLabel", { input: { source, ...at, taskId: task2, label: "Ready-For-Agent" } }],
      ["ReadyTasks", { input: { ...ofWebsite, label: "ready-for-agent" } }],
      ["ReadyTasks", { input: { ...ofWebsite, label: "ready" } }],
    ];
    const mcp = yield* viaMcp(calls);
    const cli = yield* viaCli(calls);
    const [added, found, unknown] = mcp.out.slice(-3);
    expect(added).toMatchObject({ reply: { replaced: null } });
    expect(found).toEqual({
      tasks: [
        {
          taskId: task2,
          title: "Launch",
          priority: "untriaged",
          sectionId: null,
          parentId: null,
          labels: ["ready-for-agent"],
          openSubtasks: [],
        },
      ],
    });
    expect(unknown).toEqual({
      _tag: "UnknownLabel",
      label: "ready",
      labels: [{ name: "ready-for-agent", description: "An agent may start it", retired: false }],
    });
    expect(cli.out).toEqual(mcp.out);
  }),
);

const IsoUtcDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const OutlineTimes = Schema.fromJsonString(
  Schema.Struct({
    tasks: Schema.Array(Schema.Struct({ id: Schema.String, createdAt: Schema.String })),
  }),
);
const LogTimes = Schema.fromJsonString(
  Schema.Struct({ entries: Schema.Array(Schema.Struct({ at: Schema.String })) }),
);

it.effect("leaves completed tasks out of ProjectOutline alike over MCP and the CLI", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      ["CreateTask", { input: { source, ...at, taskId: task2, title: "Launch" } }],
      ["AddBlocker", { input: { source, ...at, taskId: task2, blockerId: task1 } }],
      ["CompleteTask", { input: { source, ...at, taskId: task1 } }],
      ["ProjectOutline", { input: { ...ofWebsite, leaveOutCompleted: true } }],
      ["ProjectOutline", { input: ofWebsite }],
    ];
    const mcp = yield* viaMcp(calls);
    const cli = yield* viaCli(calls);
    const [leftOut, everyTask] = mcp.out.slice(-2);
    expect(leftOut).toMatchObject({
      tasks: [{ id: task2, title: "Launch", status: "open", blockedBy: [task1] }],
      completedLeftOut: 1,
    });
    expect(everyTask).toMatchObject({
      tasks: [
        { id: task1, status: "completed" },
        { id: task2, status: "open" },
      ],
      completedLeftOut: 0,
    });
    expect(cli.out).toEqual(mcp.out);
  }),
);

it.effect("answers a strong write once Day has it, and lists the write in Day and ActiveDays", () =>
  Effect.gen(function* () {
    const calls: Calls = [
      ...setup,
      ["TaskActivityLog", { input: { taskId: task1 }, take: 1 }],
      [
        "Day",
        new FromEarlier((earlier) => ({ input: { on: writtenOn(earlier), timeZone: "UTC" } })),
      ],
      [
        "ActiveDays",
        new FromEarlier((earlier) => ({
          input: { month: writtenOn(earlier).slice(0, 7), timeZone: "UTC" },
        })),
      ],
    ];
    const mcp = yield* viaMcp(calls);
    const cli = yield* viaCli(calls);
    const answers = (out: ReadonlyArray<unknown>) => out.slice(setup.length + 1);
    expect(setup.map(([call]) => call)).toContain("CreateTask");
    expect(answers(mcp.out)).toEqual([
      {
        tasksCreated: [
          {
            taskId: task1,
            title: "Homepage",
            projectId: website,
            projectName: "Website",
            status: "open",
            at: "<at>",
          },
        ],
        tasksCompleted: [],
        notesAdded: [],
      },
      { days: [writtenOn(mcp.raw)] },
    ]);
    expect(answers(cli.out)).toEqual(answers(mcp.out).with(1, { days: [writtenOn(cli.raw)] }));
  }),
);

it.effect(
  "says when a task was created in ProjectOutline, waiting for a strong write's receipt",
  () =>
    Effect.gen(function* () {
      const written = setup.findIndex(([call]) => call === "CreateTask");
      const calls: Calls = [
        ...setup,
        [
          "ProjectOutline",
          new FromEarlier((earlier) => ({
            input: ofWebsite,
            atLeast: Schema.decodeUnknownSync(Receipt)(earlier[written]),
          })),
        ],
        ["TaskActivityLog", { input: { taskId: task1 }, take: 1 }],
      ];
      for (const { raw } of [yield* viaMcp(calls), yield* viaCli(calls)]) {
        const [outline, log] = raw.slice(setup.length);
        const { tasks } = Schema.decodeUnknownSync(OutlineTimes)(outline);
        const { entries } = Schema.decodeUnknownSync(LogTimes)(log);
        expect(tasks).toEqual([{ id: task1, createdAt: expect.stringMatching(IsoUtcDateTime) }]);
        expect(tasks.map(({ createdAt }) => createdAt)).toEqual(entries.map(({ at }) => at));
      }
    }),
);

it.effect("refuses spaceId on a read that takes no input", () =>
  Effect.gen(function* () {
    const { out } = yield* viaMcp([
      ["ListProjects", { input: inSpace }],
      ["ListPeople", { input: inSpace }],
      ["ListSources", { input: inSpace }],
    ]);
    expect(out).toEqual([
      expect.stringContaining(`Expected never\n  at ["input"]["spaceId"]`),
      expect.stringContaining(`Expected never\n  at ["input"]["spaceId"]`),
      expect.stringContaining(`Expected never\n  at ["input"]["spaceId"]`),
    ]);
  }),
);
