import type { GuideTopic } from "./guide-topic.ts";
import activity from "./pages/activity.md";
import catchUp from "./pages/catch-up.md";
import index from "./pages/index.md";
import notes from "./pages/notes.md";
import people from "./pages/people.md";
import relations from "./pages/relations.md";
import rejections from "./pages/rejections.md";
import sources from "./pages/sources.md";

export const GuideIndex: string = index;

export const GuidePages: { readonly [T in GuideTopic]: string } = {
  people,
  sources,
  relations,
  notes,
  "catch-up": catchUp,
  activity,
  rejections,
};
