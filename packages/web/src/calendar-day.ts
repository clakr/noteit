import { CalendarDay } from "@noteit/domain/calendar-day";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { browserTimeZone, localNow } from "./local-time.ts";

export type CalendarDay = typeof CalendarDay.Type;

export const parseCalendarDay: (param: string) => Option.Option<CalendarDay> =
  Schema.decodeUnknownOption(CalendarDay);

const startOf = (day: CalendarDay): DateTime.Utc => DateTime.makeUnsafe(day);

export const formatCalendarDay = (day: CalendarDay): string =>
  DateTime.formatUtc(startOf(day), {
    locale: "en",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const twoDigits = (part: number): string => String(part).padStart(2, "0");

export const monthOfCalendarDay = (day: CalendarDay): string => {
  const start = startOf(day);
  return `${DateTime.getPartUtc(start, "year")}-${twoDigits(DateTime.getPartUtc(start, "month"))}`;
};

export const calendarDayToday = (now: Date | number): CalendarDay =>
  DateTime.formatIsoDate(localNow(now));

export const calendarDayOf = (at: DateTime.Utc): CalendarDay =>
  DateTime.formatIsoDate(DateTime.setZone(at, browserTimeZone()));

const ages = [
  { unit: "year", days: 365 },
  { unit: "month", days: 30 },
  { unit: "day", days: 1 },
] as const;

const relativeDays = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const relativeUnits = new Intl.RelativeTimeFormat("en", { numeric: "always" });

export const ageOfCalendarDay = (day: CalendarDay, today: CalendarDay): string => {
  const ago = Math.max(0, Duration.toDays(DateTime.distance(startOf(day), startOf(today))));
  const fit = ages.find(({ days }) => ago >= days);
  return fit === undefined || fit.unit === "day"
    ? relativeDays.format(-ago, "day")
    : relativeUnits.format(-Math.floor(ago / fit.days), fit.unit);
};

export const dayPageTitle = (param: string): string =>
  Option.match(parseCalendarDay(param), {
    onNone: () => "Not a valid day",
    onSome: formatCalendarDay,
  });

export const calendarLocale = (browserLocale: string): string => {
  try {
    const region = new Intl.Locale(browserLocale).maximize().region;
    return region === undefined ? "en" : `en-${region}`;
  } catch {
    return "en";
  }
};
