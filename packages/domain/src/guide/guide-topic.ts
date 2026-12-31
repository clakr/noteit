import * as Schema from "effect/Schema";

export const GuideTopics = [
  "projects",
  "tasks",
  "labels",
  "people",
  "sources",
  "relations",
  "notes",
  "references",
  "catch-up",
  "activity",
  "writing",
  "conventions",
  "rejections",
  "changes",
] as const;

export const GuideTopic = Schema.Literals(GuideTopics);
export type GuideTopic = typeof GuideTopic.Type;
