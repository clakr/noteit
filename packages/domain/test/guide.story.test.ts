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

  it("refuses an unknown topic, naming the topics there are", () => {
    const decode = Schema.decodeUnknownExit(Schema.Struct(GuideInput));
    const refused = decode({ topic: "billing" });
    expect(refused._tag).toBe("Failure");
    const message = String(refused);
    expect(GuideTopics.filter((topic) => !message.includes(`"${topic}"`))).toEqual([]);
  });

  it("keeps the index within 12,000 characters", () => {
    expect(GuideIndex.length).toBeLessThanOrEqual(12_000);
  });

  const sectionOf = (heading: string) => {
    const start = GuideIndex.indexOf(`\n${heading}\n`);
    const end = GuideIndex.indexOf("\n## ", start + 1);
    return GuideIndex.slice(start, end === -1 ? undefined : end);
  };
  const linesIn = (text: string) =>
    Array.from(text.matchAll(/^- `([\w-]+)`(?: \(([^)]*)\))?: /gm), ([, name, fields]) => ({
      name,
      fields: Array.from((fields ?? "").matchAll(/`(\w+)`/g), ([, field]) => field),
    }));
  const listedIn = (text: string) => linesIn(text).map(({ name }) => name);

  it("lists every topic on the index with when to read it", () => {
    const listed = listedIn(sectionOf("## Topics"));
    expect(GuideTopics.filter((topic) => !listed.includes(topic))).toEqual([]);
  });

  it("names every call agents can make on the index", () => {
    expect(AgentCalls.filter((call) => !GuideIndex.includes(`\`${call}\``))).toEqual([]);
  });

  it("lists each call once, under Commands or Queries as it is one", () => {
    const calls = sectionOf("## Calls");
    const split = calls.indexOf("\n### Queries\n");
    const queryNames = new Set<string>(Noteit.queries.map((query) => query.queryName));
    expect({
      commands: listedIn(calls.slice(0, split)).toSorted(),
      queries: listedIn(calls.slice(split)).toSorted(),
    }).toEqual({
      commands: AgentCalls.filter((call) => !queryNames.has(call)).toSorted(),
      queries: AgentCalls.filter((call) => queryNames.has(call)).toSorted(),
    });
  });

  const propertiesOf = (ast: SchemaAST.AST) =>
    SchemaAST.isObjects(ast) ? ast.propertySignatures : [];
  const inputs = new Map(
    AgentApi.serves
      .filter((entry) => AgentCalls.some((call) => call === entry.rpc._tag))
      .map((entry) => {
        const payload = "payloadSchema" in entry.rpc ? entry.rpc.payloadSchema : undefined;
        const payloadAst = Schema.isSchema(payload) ? payload.ast : undefined;
        const input = payloadAst && propertiesOf(payloadAst).find((p) => p.name === "input");
        const fields = input ? propertiesOf(input.type) : [];
        const named = (optional: boolean) =>
          fields
            .filter((p) => SchemaAST.isOptional(p.type) === optional)
            .map((p) => String(p.name));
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
      [...inputs].map(([call, input]) => [
        call,
        input.required.filter((name) => !shared.has(name)).toSorted(),
      ]),
    );
    const named = Object.fromEntries(
      linesIn(sectionOf("## Calls")).map(({ name, fields }) => [name, fields.toSorted()]),
    );
    expect(named).toEqual(required);
  });

  it("holds what the index says every call shares", () => {
    const line =
      sectionOf("## Calls")
        .split("\n")
        .find((text) => text.includes("takes `spaceId`")) ?? "";
    const namesBetween = (from: string, to: string) => {
      const start = line.indexOf(from);
      const end = line.indexOf(to, start);
      return start === -1 || end === -1
        ? []
        : Array.from(line.slice(start, end).matchAll(/`(\w+)`/g), ([, name]) => name).toSorted();
    };
    const queryNames = new Set<string>(Noteit.queries.map((query) => query.queryName));
    const isCommand = (call: string) => !queryNames.has(call);
    expect({
      withoutSpaceId: callsWhere((input) => !input.required.includes("spaceId")),
      optionalProjectId: callsWhere((input) => input.optional.includes("projectId")),
      commandsWithoutSource: callsWhere((input) => !input.required.includes("source")).filter(
        isCommand,
      ),
      optionalSource: callsWhere((input) => input.optional.includes("source")),
      queriesWithSource: callsWhere(
        (input) => input.required.includes("source") || input.optional.includes("source"),
      ).filter((call) => !isCommand(call)),
    }).toEqual({
      withoutSpaceId: namesBetween("Every call but", "takes `spaceId`"),
      optionalProjectId: [],
      commandsWithoutSource: namesBetween("optional only on", "."),
      optionalSource: namesBetween("optional only on", "."),
      queriesWithSource: [],
    });
  });

  it("points only to topics there are", () => {
    const pages = [GuideIndex, ...Object.values(GuidePages)];
    const pointed = pages.flatMap((page) =>
      Array.from(page.matchAll(/read topic `([^`]+)`/g), ([, topic]) => topic),
    );
    expect(pointed.length).toBeGreaterThan(0);
    expect(pointed.filter((topic) => !GuideTopics.some((known) => known === topic))).toEqual([]);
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
