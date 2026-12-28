import { describe, expect, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";
import { CalendarMonth } from "../src/calendar-month.ts";
import { TimeZone } from "../src/time-zone.ts";

const refusalOf = (decoded: Exit.Exit<unknown, unknown>) =>
  Exit.isFailure(decoded) ? String(decoded.cause) : null;
const timeZoneRefusal = (input: unknown) => refusalOf(Schema.decodeUnknownExit(TimeZone)(input));
const monthRefusal = (input: unknown) => refusalOf(Schema.decodeUnknownExit(CalendarMonth)(input));

describe("TimeZone", () => {
  it("accepts an IANA name, as a named zone", () => {
    const zone = Schema.decodeUnknownSync(TimeZone)("Europe/Berlin");
    expect(DateTime.zoneToString(zone)).toBe("Europe/Berlin");
  });

  it.each(["Mars/Olympus_Mons", "", "Berlin", "UTC+1"])(
    "refuses %j, saying it expects an IANA time zone",
    (input) => {
      expect(timeZoneRefusal(input)).toContain("Expected a valid IANA time zone");
    },
  );
});

describe("CalendarMonth", () => {
  it.each(["2026-02", "2026-12", "1999-01"])("accepts %s", (input) => {
    expect(Schema.is(CalendarMonth)(input)).toBe(true);
  });

  it.each(["2026-2", "2026-02-01", "26-02", "February 2026", ""])(
    "refuses %j, saying it expects YYYY-MM",
    (input) => {
      expect(monthRefusal(input)).toContain("Expected a month that exists, as YYYY-MM");
    },
  );

  it.each(["2026-00", "2026-13"])("refuses %s, a month that doesn't exist", (input) => {
    expect(monthRefusal(input)).toContain("Expected a month that exists, as YYYY-MM");
  });
});
