import { guidePages } from "./guide-pages.generated.ts";
import type { GuideTopic } from "./guide-topic.ts";

export const GuideIndex: string = guidePages.index;

export const GuidePages: { readonly [T in GuideTopic]: string } = {
  projects: guidePages.projects,
  tasks: guidePages.tasks,
  labels: guidePages.labels,
  people: guidePages.people,
  sources: guidePages.sources,
  relations: guidePages.relations,
  notes: guidePages.notes,
  references: guidePages.references,
  "catch-up": guidePages["catch-up"],
  activity: guidePages.activity,
  writing: guidePages.writing,
  conventions: guidePages.conventions,
  rejections: guidePages.rejections,
  changes: guidePages.changes,
};
