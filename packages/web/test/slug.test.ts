import { describe, expect, it } from "vitest";
import { slug } from "../src/slug.ts";

describe("slug", () => {
  it("lowercases and strips accents", () => {
    expect(slug("Café déjà")).toBe("cafe-deja");
  });

  it("spells out letters Unicode doesn't decompose", () => {
    expect(slug("Straße")).toBe("strasse");
    expect(slug("Łódź")).toBe("lodz");
    expect(slug("ẞ Ø Æ Œ Ł Đ Þ ø æ œ đ þ")).toBe("ss-o-ae-oe-l-d-th-o-ae-oe-d-th");
  });

  it("turns each run of other characters into one dash, trimmed from the ends", () => {
    expect(slug("  Fix the -- login, now!! ")).toBe("fix-the-login-now");
    expect(slug("v2.0 / Q3_plan")).toBe("v2-0-q3-plan");
  });

  it("cuts a long slug at the last dash before 60 characters", () => {
    expect(slug("Plan the launch of the new website for the client in early June next year")).toBe(
      "plan-the-launch-of-the-new-website-for-the-client-in-early",
    );
  });

  it("cuts at 60 characters when there's no dash to cut at", () => {
    expect(slug("a".repeat(70))).toBe("a".repeat(60));
  });

  it("gives no slug when nothing is left", () => {
    expect(slug("日本語")).toBeUndefined();
    expect(slug("!!! ---")).toBeUndefined();
  });
});
