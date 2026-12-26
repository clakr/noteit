import * as Effect from "effect/Effect";
import { GuideIndex, GuidePages } from "./guide-text.ts";
import { Guide } from "./guide.query.ts";

export const GuideLive = Guide.toLayer(
  Effect.succeed(({ topic }) =>
    Effect.succeed({ guide: topic === undefined ? GuideIndex : GuidePages[topic] }),
  ),
);
