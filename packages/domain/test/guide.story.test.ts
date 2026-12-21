import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { AgentCalls } from "../src/agent-api.api.ts";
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
});
