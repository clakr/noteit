import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "@effect/vitest";
import {
  generatedFile,
  guideVersionOf,
  readGuidePages,
  renderGuidePages,
} from "../scripts/guide-pages.ts";
import { guidePages } from "../src/guide/guide-pages.generated.ts";

it("keeps the generated guide pages in step with the .md pages", () => {
  const committed = existsSync(generatedFile) ? readFileSync(generatedFile, "utf8") : "";
  expect(committed, "Run `pnpm run guide:build` after editing a guide page.").toBe(
    renderGuidePages(readGuidePages()),
  );
});

it("tells agents when to add a reference, that its body may copy the material, and how to fix one", () => {
  const page = guidePages.references;
  expect(page).toContain("data from a website or a file");
  expect(page).toContain("copy the material's exact words");
  expect(page).toContain("remove it with `RemoveReference` and add it again");
});

it("gives a new guide version when a page's text, name or boundary changes", () => {
  const pages = { index: "Call Guide first.", tasks: "Start a task." };
  const versions = [
    pages,
    { ...pages, tasks: "Start a task!" },
    { index: pages.index, people: pages.tasks },
    { index: "Call Guide first.tasks", tasks: "Start a task." },
    { index: "Call Guide", tasks: " first.Start a task." },
    { ...pages, people: "" },
  ].map(guideVersionOf);
  expect(versions).toEqual(versions.map(() => expect.stringMatching(/^[0-9a-f]{8}$/)));
  expect(new Set(versions).size).toBe(versions.length);
});

it("keeps the guide version when only the changes page changes", () => {
  const pages = { index: "Call Guide first.", tasks: "Start a task." };
  expect(guideVersionOf({ ...pages, changes: "One entry." })).toBe(guideVersionOf(pages));
  expect(guideVersionOf({ ...pages, changes: "Two entries." })).toBe(guideVersionOf(pages));
});
