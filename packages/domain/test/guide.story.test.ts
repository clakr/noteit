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
});
