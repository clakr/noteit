import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";
import { LoginProviderId } from "../src/auth/login-provider.ts";

describe("LoginProviderId", () => {
  it("takes only characters that are safe in a URL and a form value", () => {
    expect(Schema.is(LoginProviderId)("github")).toBe(true);
    for (const unsafe of ["", "git hub", "a/b", "a?b", "a&b", "a:b"])
      expect(Schema.is(LoginProviderId)(unsafe)).toBe(false);
  });
});
