import { CalendarDay } from "@noteit/domain/calendar-day";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { localNow } from "./follow-up-date.ts";

export const DayDate = CalendarDay.pipe(Schema.brand("DayDate"));
export type DayDate = typeof DayDate.Type;

const decodeDay = Schema.decodeUnknownOption(DayDate);

export const parseDay = (param: string): Option.Option<DayDate> => decodeDay(param);

export const formatDay = (day: DayDate): string =>
  DateTime.formatUtc(DateTime.makeUnsafe(day), {
    locale: "en",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

export const dayTitle = (param: string): string =>
  Option.match(parseDay(param), { onNone: () => "Not a valid day", onSome: formatDay });

export const dayToday = (now: Date | number): DayDate =>
  DayDate.make(DateTime.formatIsoDate(localNow(now)));

export const monthOf = (day: DayDate): string => day.slice(0, "YYYY-MM".length);

export const calendarLocale = (browserLocale: string): string => {
  try {
    const region = new Intl.Locale(browserLocale).maximize().region;
    return region === undefined ? "en" : `en-${region}`;
  } catch {
    return "en";
  }
};
