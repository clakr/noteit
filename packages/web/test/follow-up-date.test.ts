import { FollowUpDate } from "@noteit/domain/task/follow-up-date";
import { describe, expect, it } from "vitest";
import { formatFollowUpDate, isBeforeToday } from "../src/follow-up-date.ts";

const justAfterMidnight = new Date(2026, 11, 27, 0, 5);
const lateEvening = new Date(2026, 11, 27, 23, 55);

describe("isBeforeToday", () => {
  it("is true for a day before today in the local calendar", () => {
    expect(isBeforeToday(FollowUpDate.make("2026-12-26"), justAfterMidnight)).toBe(true);
    expect(isBeforeToday(FollowUpDate.make("2025-12-30"), lateEvening)).toBe(true);
  });

  it("is false for today and later days", () => {
    expect(isBeforeToday(FollowUpDate.make("2026-12-27"), justAfterMidnight)).toBe(false);
    expect(isBeforeToday(FollowUpDate.make("2026-12-27"), lateEvening)).toBe(false);
    expect(isBeforeToday(FollowUpDate.make("2027-01-02"), lateEvening)).toBe(false);
  });
});

describe("formatFollowUpDate", () => {
  it("gives the month and day for a day in the current year", () => {
    expect(formatFollowUpDate(FollowUpDate.make("2026-12-20"), lateEvening)).toBe("Dec 20");
    expect(formatFollowUpDate(FollowUpDate.make("2026-01-03"), justAfterMidnight)).toBe("Jan 3");
  });

  it("adds the year for a day in another year", () => {
    expect(formatFollowUpDate(FollowUpDate.make("2027-01-05"), lateEvening)).toBe("Jan 5, 2027");
    expect(formatFollowUpDate(FollowUpDate.make("2025-12-20"), lateEvening)).toBe("Dec 20, 2025");
  });
});
