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

  it("lists every topic on the index with when to read it", () => {
    const listed = [...GuideIndex.matchAll(/^- `([\w-]+)`: /gm)].map(([, topic]) => topic);
    expect(GuideTopics.filter((topic) => !listed.includes(topic))).toEqual([]);
  });

  it("names every call agents can make on the index", () => {
    expect(AgentCalls.filter((call) => !GuideIndex.includes(`\`${call}\``))).toEqual([]);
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
