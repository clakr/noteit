import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import { dayToday, formatDay, parseDay } from "../src/day.ts";

describe("parseDay", () => {
  it("accepts a day that exists, as YYYY-MM-DD", () => {
    expect(Option.getOrNull(parseDay("2026-12-27"))).toBe("2026-12-27");
    expect(Option.getOrNull(parseDay("2028-02-29"))).toBe("2028-02-29");
  });

  it.each(["2026-13-40", "2026-02-30", "2027-02-29", "2026-1-5", "26-12-27", "tomorrow", ""])(
    "rejects %j",
    (param) => {
      expect(Option.isNone(parseDay(param))).toBe(true);
    },
  );
});

describe("formatDay", () => {
  it("writes the day out with its weekday", () => {
    const day = Option.getOrThrow(parseDay("2026-12-27"));
    expect(formatDay(day)).toBe("Sunday, December 27, 2026");
  });

  it("keeps the day whatever the time zone", () => {
    const day = Option.getOrThrow(parseDay("2027-01-01"));
    expect(formatDay(day)).toBe("Friday, January 1, 2027");
  });
});

describe("dayToday", () => {
  it("is the local calendar day, just after midnight and late in the evening", () => {
    expect(dayToday(new Date(2026, 11, 27, 0, 5))).toBe("2026-12-27");
    expect(dayToday(new Date(2026, 11, 27, 23, 55))).toBe("2026-12-27");
    expect(dayToday(new Date(2027, 0, 1, 0, 0))).toBe("2027-01-01");
  });
});
