import * as Domain from "@alchemy.run/domain";
import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Schema from "effect/Schema";
import * as SchemaAST from "effect/SchemaAST";
import { AgentApi, AgentCalls } from "../src/agent-api.api.ts";
import { Noteit } from "../src/noteit.model.ts";
import { storyOptions } from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);
import { Guide, GuideInput } from "../src/guide/guide.query.ts";
import { guideVersion } from "../src/guide/guide-pages.generated.ts";
import { GuideIndex, GuidePages } from "../src/guide/guide-text.ts";
import { GuideTopics } from "../src/guide/guide-topic.ts";

describe("Guide", () => {
  it.effect("answers the index with no topic", () =>
    story(Story.query(Guide, {}, { guide: GuideIndex })),
  );

  it.effect("answers each topic with its page", () =>
    story(
      ...GuideTopics.map((topic) => Story.query(Guide, { topic }, { guide: GuidePages[topic] })),
    ),
  );

  it.effect("answers the conventions, each pointing to the topic for its calls", () =>
    story(
      Story.query(Guide, { topic: "conventions" }, ({ guide }) => {
        expect(
          [
            "`AddToAsk`",
            "`resolution: notPlanned`",
            "`parentReady`",
            "`outcome`",
            "`AddReference`",
          ].filter((name) => !guide.includes(name)),
        ).toEqual([]);
        const pointers = guide
          .split("\n- ")
          .slice(1)
          .map((convention) => convention.match(/Read topic `([^`]+)`/)?.[1] ?? null);
        expect(pointers).toEqual([
          null,
          "people",
          "tasks",
          "tasks",
          "tasks",
          null,
          "relations",
          "tasks",
          "references",
        ]);
      }),
    ),
  );

  it.effect("answers the changes, with the newest entry at the current guide version", () =>
    story(
      Story.query(Guide, { topic: "changes" }, ({ guide }) => {
        const versions = Array.from(
          guide.matchAll(/^## (.*)$/gm),
          ([, heading = ""]) => heading.match(/^`([0-9a-f]{8})` \(\d{4}-\d{2}-\d{2}\)$/)?.[1],
        );
        expect(versions).not.toContain(undefined);
        expect(
          versions[0],
          "The guide changed. Add an entry at the top of packages/domain/src/guide/pages/changes.md " +
            "with the guideVersion `pnpm run guide:build` prints, then run it again.",
        ).toBe(guideVersion);
      }),
    ),
  );

  it("refuses an unknown topic, naming the topics there are", () => {
    const decode = Schema.decodeUnknownExit(Schema.Struct(GuideInput));
    const refused = decode({ topic: "billing" });
    expect(refused._tag).toBe("Failure");
    const message = String(refused);
    expect(GuideTopics.filter((topic) => !message.includes(`"${topic}"`))).toEqual([]);
  });

  it("states on the index what to do when a reply shows another guide version", () => {
    const rule =
      GuideIndex.split("\n").find((line) => line.startsWith("Every reply over MCP")) ?? "";
    expect(rule).toContain("starts with `guideVersion`");
    expect(rule).toContain("a different one, read topic `changes` before your next write");
    expect(rule).toContain("If you don't have one, read the guide");
    expect(rule).toContain("In scripts, always return `guideVersion`");
  });

  it("keeps the index within 10,000 characters, and each topic page within 12,000", () => {
    expect({
      index: GuideIndex.length <= 10_000,
      pages: GuideTopics.filter((topic) => GuidePages[topic].length > 12_000),
    }).toEqual({ index: true, pages: [] });
  });

  const sectionOf = (page: string, heading: string) => {
    const start = page.indexOf(`\n${heading}\n`);
    if (start === -1) return "";
    const end = page.indexOf("\n## ", start + 1);
    return page.slice(start, end === -1 ? undefined : end);
  };
  const linesIn = (text: string) =>
    Array.from(text.matchAll(/^- `([\w-]+)`(?: \(([^)]*)\))?: /gm), ([, name = "", fields]) => ({
      name,
      fields: Array.from((fields ?? "").matchAll(/`(\w+)`/g), ([, field]) => field),
    }));
  const queryNames = new Set<string>(Noteit.queries.map((query) => query.queryName));
  const kindOf = (call: string) => (queryNames.has(call) ? "query" : "command");
  const headingKinds: Record<string, string> = { Commands: "command", Queries: "query" };

  const listings = GuideTopics.flatMap((topic) =>
    sectionOf(GuidePages[topic], "## Calls")
      .split("\n### ")
      .flatMap((part, index) => {
        const heading = index === 0 ? undefined : part.slice(0, part.indexOf("\n"));
        return linesIn(part).map((line) => ({ topic, heading, ...line }));
      }),
  );
  const listedOn = (topic: string) =>
    listings
      .filter((listing) => listing.topic === topic)
      .map(({ name }) => name)
      .toSorted();

  const onIndexOnly = new Set(["Guide", "WhoAmI"]);
  const topicCalls = AgentCalls.filter((call) => !onIndexOnly.has(call));

  it("lists every call but Guide and WhoAmI exactly once across the topic pages", () => {
    expect(listings.map(({ name }) => name).toSorted()).toEqual(topicCalls.toSorted());
  });

  it("names Guide and WhoAmI in the index's general rules", () => {
    const rules = GuideIndex.replace(/^- `[\w-]+`: .*$/gm, "");
    expect([...onIndexOnly].filter((call) => !rules.includes(`\`${call}\``))).toEqual([]);
  });

  it("lists each call under Commands or Queries as it is one, unless its page has only one kind", () => {
    const misplaced = listings.filter(({ topic, heading, name }) => {
      if (heading !== undefined) return headingKinds[heading] !== kindOf(name);
      const onPage = listings.filter((listing) => listing.topic === topic);
      return (
        onPage.some((listing) => listing.heading !== undefined) ||
        new Set(onPage.map((listing) => kindOf(listing.name))).size !== 1
      );
    });
    expect(misplaced).toEqual([]);
  });

  const propertiesOf = (ast: SchemaAST.AST) =>
    SchemaAST.isObjects(ast) ? ast.propertySignatures : [];
  const agentCalls = AgentApi.serves.filter((entry) =>
    AgentCalls.some((call) => call === entry.rpc._tag),
  );
  const inputFieldsOf = (entry: (typeof AgentApi.serves)[number]) => {
    const payload = "payloadSchema" in entry.rpc ? entry.rpc.payloadSchema : undefined;
    const payloadAst = Schema.isSchema(payload) ? payload.ast : undefined;
    const input = payloadAst && propertiesOf(payloadAst).find((p) => p.name === "input");
    return input ? propertiesOf(input.type) : [];
  };
  const inputs = new Map(
    agentCalls.map((entry) => {
      const fields = inputFieldsOf(entry);
      const named = (optional: boolean) =>
        fields.filter((p) => SchemaAST.isOptional(p.type) === optional).map((p) => String(p.name));
      return [entry.rpc._tag, { required: named(false), optional: named(true) }];
    }),
  );
  const callsWhere = (holds: (input: { required: string[]; optional: string[] }) => boolean) =>
    [...inputs]
      .filter(([, input]) => holds(input))
      .map(([call]) => call)
      .toSorted();

  it("names each call's required input fields, past those every call shares", () => {
    const shared = new Set(["spaceId", "projectId", "source"]);
    const required = Object.fromEntries(
      [...inputs]
        .filter(([call]) => !onIndexOnly.has(call))
        .map(([call, input]) => [
          call,
          input.required.filter((name) => !shared.has(name)).toSorted(),
        ]),
    );
    const named = Object.fromEntries(listings.map(({ name, fields }) => [name, fields.toSorted()]));
    expect(named).toEqual(required);
  });

  it("maps each topic on the index to when to read it and the calls its page lists", () => {
    const mapped = Array.from(
      sectionOf(GuideIndex, "## Topics").matchAll(/^- `([\w-]+)`: (.*)$/gm),
      ([, topic = "", rest = ""]) => {
        const [when = "", calls = ""] = rest.split(" Calls: ");
        return {
          topic,
          when: when.length > 0,
          calls: Array.from(calls.matchAll(/`(\w+)`/g), ([, call]) => call).toSorted(),
        };
      },
    );
    expect(mapped.toSorted((a, b) => a.topic.localeCompare(b.topic))).toEqual(
      GuideTopics.map((topic) => ({ topic, when: true, calls: listedOn(topic) })).toSorted((a, b) =>
        a.topic.localeCompare(b.topic),
      ),
    );
  });

  it("holds what the index says every call shares", () => {
    const line = GuideIndex.split("\n").find((text) => text.includes("takes `spaceId`")) ?? "";
    const namesBetween = (from: string, to: string) => {
      const start = line.indexOf(from);
      const end = line.indexOf(to, start);
      return start === -1 || end === -1
        ? []
        : Array.from(line.slice(start, end).matchAll(/`(\w+)`/g), ([, name]) => name).toSorted();
    };
    const isCommand = (call: string) => kindOf(call) === "command";
    expect(line).toContain("Every write takes `spaceId` and no read does");
    expect({
      commandsWithoutSpaceId: callsWhere((input) => !input.required.includes("spaceId")).filter(
        isCommand,
      ),
      queriesWithSpaceId: callsWhere(
        (input) => input.required.includes("spaceId") || input.optional.includes("spaceId"),
      ).filter((call) => !isCommand(call)),
      optionalProjectId: callsWhere((input) => input.optional.includes("projectId")),
      commandsWithoutSource: callsWhere((input) => !input.required.includes("source")).filter(
        isCommand,
      ),
      optionalSource: callsWhere((input) => input.optional.includes("source")),
      queriesWithSource: callsWhere(
        (input) => input.required.includes("source") || input.optional.includes("source"),
      ).filter((call) => !isCommand(call)),
    }).toEqual({
      commandsWithoutSpaceId: [],
      queriesWithSpaceId: [],
      optionalProjectId: [],
      commandsWithoutSource: namesBetween("optional only on", "."),
      optionalSource: namesBetween("optional only on", "."),
      queriesWithSource: [],
    });
  });

  it("points only to topics there are, from the guide and from call descriptions", () => {
    const texts = [
      GuideIndex,
      ...Object.values(GuidePages),
      ...agentCalls.map((entry) => entry.annotations.description ?? ""),
    ];
    const pointed = texts.flatMap((text) =>
      Array.from(text.matchAll(/read topic `([^`]+)`/gi), ([, topic]) => topic),
    );
    expect(pointed.length).toBeGreaterThan(0);
    expect(pointed.filter((topic) => !GuideTopics.some((known) => known === topic))).toEqual([]);
  });

  it("points each call to the topic whose page lists it, and Guide and WhoAmI to none", () => {
    const pointedTo = (description: string) =>
      Array.from(
        description.matchAll(/Read topic `([^`]+)`(?! for readable Markdown)/g),
        ([, topic]) => topic,
      );
    expect(
      Object.fromEntries(
        agentCalls.map((entry) => [entry.rpc._tag, pointedTo(entry.annotations.description ?? "")]),
      ),
    ).toEqual(
      Object.fromEntries([
        ...listings.map(({ name, topic }) => [name, [topic]]),
        ...[...onIndexOnly].map((call) => [call, []]),
      ]),
    );
  });

  const descriptionsOf = (entry: (typeof AgentApi.serves)[number]) => ({
    call: entry.rpc._tag,
    description: entry.annotations.description ?? "",
    // Effect keeps `annotate` descriptions on the field's type and `annotateKey` ones on its key
    // context (effect/src/SchemaAST.ts `annotateKey`, `resolveDescription`).
    fieldDescriptions: inputFieldsOf(entry).flatMap((p) => [
      SchemaAST.resolveDescription(p.type) ?? "",
      String(p.type.context?.annotations?.["description"] ?? ""),
    ]),
  });

  it("points every write that takes Markdown to topic writing", () => {
    const takingMarkdown = agentCalls
      .map(descriptionsOf)
      .filter(
        ({ call, description, fieldDescriptions }) =>
          kindOf(call) === "command" &&
          [description, ...fieldDescriptions].some((text) => text.includes("Markdown")),
      );
    expect(takingMarkdown.length).toBeGreaterThan(0);
    expect(
      takingMarkdown
        .filter(({ description }) => !description.includes("Read topic `writing`"))
        .map(({ call }) => call),
    ).toEqual([]);
  });

  const writeDates = [
    "`Evidence, 2026-12-20:`",
    "`## Reactive-step research (2026-12-20)`",
    "`## Decision (2026-12-20)`",
    "`## <person> told (2026-12-20)`",
  ];
  const statesTheDateRule = (page: string) => /never (write|put) the date/i.test(page);

  it("states the date rule once, on the writing page, with what not to write", () => {
    expect(writeDates.filter((example) => !GuidePages.writing.includes(example))).toEqual([]);
    expect(statesTheDateRule(GuidePages.writing)).toBe(true);
    expect(GuidePages.writing).toContain("a title, description, note, FYI, outcome or reference");
    expect(
      [
        GuideIndex,
        ...GuideTopics.filter((topic) => topic !== "writing").map((topic) => GuidePages[topic]),
      ].filter(statesTheDateRule),
    ).toEqual([]);
  });

  it("keeps the timestamps on the notes and tasks pages, which point to topic writing for the date rule", () => {
    expect(GuidePages.notes).toContain("`addedAt`");
    expect(GuidePages.notes).toContain("`editedAt`");
    expect(GuidePages.notes).toContain("read topic `writing`");
    expect(GuidePages.tasks).toContain("read topic `writing`");
  });

  describe("Rejections table", () => {
    const section = GuidePages.rejections;
    const tabled = [...section.matchAll(/^\| `\w+`(?:, `\w+`)* \|/gm)].flatMap(([row]) =>
      Array.from(row.matchAll(/(?<=`)\w+(?=`)/g), ([tag]) => tag),
    );
    const calls = AgentApi.serves.filter((entry) =>
      AgentCalls.some((call) => call === entry.rpc._tag),
    );
    const rejected = calls.flatMap((entry) =>
      ("definition" in entry ? (entry.definition.rejects ?? []) : entry.rejects).map(
        (rejection) => rejection.tag,
      ),
    );
    const middlewareErrors = [
      ...new Set(calls.flatMap((entry) => entry.middleware.map((middleware) => middleware.error))),
    ].filter((error) => !SchemaAST.isNever(error.ast));
    const failedOutsideDecide = Schema.Union([
      ...middlewareErrors,
      Domain.CommandIdReused,
      Domain.ConsistencyTimeout,
    ]).pipe(Schema.toTaggedUnion("_tag")).discriminants;
    const returnable = [...new Set([...rejected, ...failedOutsideDecide])];

    it("lists every rejection an agent call can return exactly once, and nothing else", () => {
      expect(tabled.toSorted()).toEqual(returnable.toSorted());
    });
  });
});
