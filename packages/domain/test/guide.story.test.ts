import * as Domain from "@alchemy.run/domain";
import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import * as Schema from "effect/Schema";
import * as SchemaAST from "effect/SchemaAST";
import { AgentApi, AgentCalls } from "../src/agent-api.api.ts";
import { Noteit } from "../src/noteit.model.ts";
import { storyOptions } from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);
import { Guide } from "../src/guide/guide.query.ts";
import { GuideText } from "../src/guide/guide-text.ts";

describe("Guide", () => {
  it.effect("answers with the guide", () => story(Story.query(Guide, {}, { guide: GuideText })));

  it("mentions every call agents can make", () => {
    expect(AgentCalls.filter((call) => !GuideText.includes(`\`${call}\``))).toEqual([]);
  });

  describe("Calls table", () => {
    const section = GuideText.slice(
      GuideText.indexOf("## Calls\n"),
      GuideText.indexOf("## Rejections"),
    );
    const rows = [...section.matchAll(/^\| `\w+`(?:, `\w+`)* \| (\w+) \|/gm)].map((row) => ({
      calls: Array.from(row[0].matchAll(/(?<=`)\w+(?=`)/g), ([call]) => call),
      kind: row[1],
    }));
    const tabled = rows.flatMap((row) => row.calls);
    const queryNames = new Set<string>(Noteit.queries.map((query) => query.queryName));

    it("lists every call agents can make exactly once", () => {
      expect(tabled.toSorted()).toEqual(AgentCalls.toSorted());
    });

    it("marks each row a query when all its calls are queries, else a command", () => {
      expect(rows).toEqual(
        rows.map(({ calls }) => ({
          calls,
          kind: calls.every((call) => queryNames.has(call)) ? "query" : "command",
        })),
      );
    });
  });

  describe("Rejections table", () => {
    const start = GuideText.indexOf("## Rejections\n");
    const end = GuideText.indexOf("\n## ", start + 1);
    const section = GuideText.slice(start, end === -1 ? undefined : end);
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
