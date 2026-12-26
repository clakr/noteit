import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "@effect/vitest";

const main = fileURLToPath(new URL("../src/main.ts", import.meta.url));

it("starts under plain Node, whose imports reach no file Node can't load", () => {
  const run = spawnSync(process.execPath, [main, "api", "--help"], { encoding: "utf8" });
  expect({ status: run.status, stderr: run.stderr }).toEqual({ status: 0, stderr: "" });
  expect(run.stdout).toContain("noteit api <subcommand>");
});
