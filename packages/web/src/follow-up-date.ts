import type { FollowUpDate } from "@noteit/domain/task/follow-up-date";

const pad = (value: number) => String(value).padStart(2, "0");

const localDay = (now: Date): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const isBeforeToday = (day: FollowUpDate, now: Date): boolean => day < localDay(now);

const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const monthDayYear = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export const formatFollowUpDate = (day: FollowUpDate, now: Date): string => {
  // A date-time without an offset is read as local time (ECMAScript Date Time String Format).
  const local = new Date(`${day}T00:00`);
  return (local.getFullYear() === now.getFullYear() ? monthDay : monthDayYear).format(local);
};
