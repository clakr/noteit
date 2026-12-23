import * as Schema from "effect/Schema";

export const GuideTopics = [
  "people",
  "sources",
  "relations",
  "notes",
  "catch-up",
  "activity",
  "rejections",
] as const;

export const GuideTopic = Schema.Literals(GuideTopics);
export type GuideTopic = typeof GuideTopic.Type;
