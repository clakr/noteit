import type { GuideTopic } from "./guide-topic.ts";
import activity from "./pages/activity.md";
import catchUp from "./pages/catch-up.md";
import index from "./pages/index.md";
import notes from "./pages/notes.md";
import people from "./pages/people.md";
import projects from "./pages/projects.md";
import relations from "./pages/relations.md";
import rejections from "./pages/rejections.md";
import sources from "./pages/sources.md";
import tasks from "./pages/tasks.md";

export const GuideIndex: string = index;

export const GuidePages: { readonly [T in GuideTopic]: string } = {
  projects,
  tasks,
  people,
  sources,
  relations,
  notes,
  "catch-up": catchUp,
  activity,
  rejections,
};
