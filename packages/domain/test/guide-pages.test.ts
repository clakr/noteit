import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "@effect/vitest";
import { generatedFile, renderGuidePages } from "../scripts/guide-pages.ts";

it("keeps the generated guide pages in step with the .md pages", () => {
  const committed = existsSync(generatedFile) ? readFileSync(generatedFile, "utf8") : "";
  expect(committed, "Run `pnpm run guide:build` after editing a guide page.").toBe(
    renderGuidePages(),
  );
});
