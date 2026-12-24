import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { GuideIndex, GuidePages } from "./guide-text.ts";
import { GuideTopic } from "./guide-topic.ts";

export const GuideInput = {
  topic: Schema.optionalKey(
    GuideTopic.annotate({
      description: "Optional. The topic page to read; leave it out for the index.",
    }),
  ),
};

export class Guide extends Domain.Query(
  "Guide",
  {
    input: GuideInput,
    success: Schema.Struct({ guide: Schema.String }),
    middleware: [Session],
  },
  {
    description: toolDescription(
      "How to use noteit, in Markdown. With no topic, the index: how arguments nest under input, " +
        "ids and retries, citing a source, every call in a line, and the topics. " +
        "With a topic, that page, such as rejections after a call is rejected. Read the index before your first call.",
      {},
    ),
  },
) {}

export const GuideLive = Guide.toLayer(
  Effect.succeed(({ topic }) =>
    Effect.succeed({ guide: topic === undefined ? GuideIndex : GuidePages[topic] }),
  ),
);
