import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import {
  calendarDayToday,
  formatCalendarDay,
  monthOfCalendarDay,
  parseCalendarDay,
} from "../src/calendar-day.ts";

describe("parseCalendarDay", () => {
  it("accepts a day that exists, as YYYY-MM-DD", () => {
    expect(Option.getOrNull(parseCalendarDay("2026-12-27"))).toBe("2026-12-27");
    expect(Option.getOrNull(parseCalendarDay("2028-02-29"))).toBe("2028-02-29");
  });

  it.each(["2026-13-40", "2026-02-30", "2027-02-29", "2026-1-5", "26-12-27", "tomorrow", ""])(
    "rejects %j",
    (param) => {
      expect(Option.isNone(parseCalendarDay(param))).toBe(true);
    },
  );
});

describe("formatCalendarDay", () => {
  it("writes the day out with its weekday", () => {
    const day = Option.getOrThrow(parseCalendarDay("2026-12-27"));
    expect(formatCalendarDay(day)).toBe("Sunday, December 27, 2026");
  });

  it("keeps the day whatever the time zone", () => {
    const day = Option.getOrThrow(parseCalendarDay("2027-01-01"));
    expect(formatCalendarDay(day)).toBe("Friday, January 1, 2027");
  });
});

describe("monthOfCalendarDay", () => {
  it.each([
    ["2026-12-27", "2026-12"],
    ["2027-01-01", "2027-01"],
    ["2027-03-31", "2027-03"],
  ])("puts %s in %s, whatever the time zone", (param, month) => {
    const day = Option.getOrThrow(parseCalendarDay(param));
    expect(monthOfCalendarDay(day)).toBe(month);
  });
});

describe("calendarDayToday", () => {
  it("is the local calendar day, just after midnight and late in the evening", () => {
    expect(calendarDayToday(new Date(2026, 11, 27, 0, 5))).toBe("2026-12-27");
    expect(calendarDayToday(new Date(2026, 11, 27, 23, 55))).toBe("2026-12-27");
    expect(calendarDayToday(new Date(2027, 0, 1, 0, 0))).toBe("2027-01-01");
  });
});
