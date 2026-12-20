import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { GuideText } from "./guide-text.ts";

export class Guide extends Domain.Query(
  "Guide",
  {
    input: {},
    success: Schema.Struct({ guide: Schema.String }),
    middleware: [Session],
  },
  {
    description: toolDescription(
      "How to use noteit, in Markdown: every call, how arguments nest under input, " +
        "ids and retries, consistency, file uploads and rejections. Read it before your first call.",
      {},
    ),
  },
) {}

export const GuideLive = Guide.toLayer(Effect.succeed(() => Effect.succeed({ guide: GuideText })));
