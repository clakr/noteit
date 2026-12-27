import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "@effect/vitest";
import { generatedFile, renderGuidePages } from "../scripts/guide-pages.ts";
import { guidePages } from "../src/guide/guide-pages.generated.ts";

it("keeps the generated guide pages in step with the .md pages", () => {
  const committed = existsSync(generatedFile) ? readFileSync(generatedFile, "utf8") : "";
  expect(committed, "Run `pnpm run guide:build` after editing a guide page.").toBe(
    renderGuidePages(),
  );
});

it("tells agents when to add a reference, that its body may copy the material, and how to fix one", () => {
  const page = guidePages.references;
  expect(page).toContain("data from a website or a file");
  expect(page).toContain("copy the material's exact words");
  expect(page).toContain("remove it with `RemoveReference` and add it again");
});
