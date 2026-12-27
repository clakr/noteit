import type { FollowUpDate } from "@noteit/domain/task/follow-up-date";
import * as DateTime from "effect/DateTime";

export const localNow = (now: Date | number): DateTime.Zoned =>
  DateTime.makeZonedUnsafe(now, { timeZone: DateTime.zoneMakeLocal() });

const zoned = (now: Date | DateTime.Zoned): DateTime.Zoned =>
  DateTime.isDateTime(now) ? now : localNow(now);

export const isBeforeToday = (day: FollowUpDate, now: Date | DateTime.Zoned): boolean =>
  DateTime.isLessThan(DateTime.makeUnsafe(day), DateTime.removeTime(zoned(now)));

export const formatFollowUpDate = (day: FollowUpDate, now: Date | DateTime.Zoned): string => {
  const date = DateTime.makeUnsafe(day);
  const sameYear = DateTime.getPartUtc(date, "year") === DateTime.getPart(zoned(now), "year");
  return DateTime.formatUtc(date, {
    locale: "en",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
};
