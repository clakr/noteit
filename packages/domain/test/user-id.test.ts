import { describe, expect, it } from "@effect/vitest";
import * as Schema from "effect/Schema";
import { projectIdOf, projectKey, spaceOf } from "../src/project/project.id.ts";
import { UserId } from "../src/user/user.id.ts";
import { website } from "./fixtures.ts";

describe("UserId", () => {
  it("refuses the key separator, so a project key splits back into its space and project", () => {
    expect(Schema.is(UserId)("u-ana/p-website")).toBe(false);
    const key = projectKey(UserId.make("u-ana"), website);
    expect(spaceOf(key)).toBe("u-ana");
    expect(projectIdOf(key)).toBe(website);
  });
});
