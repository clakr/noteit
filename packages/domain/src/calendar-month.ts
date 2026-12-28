import * as Schema from "effect/Schema";
import { CalendarDay } from "./calendar-day.ts";

const IsoMonth = /^\d{4}-\d{2}$/;

const isCalendarMonth = (month: string): boolean =>
  IsoMonth.test(month) && Schema.is(CalendarDay)(`${month}-01`);

export const CalendarMonth = Schema.String.pipe(
  Schema.check(Schema.makeFilter(isCalendarMonth, { expected: "a month that exists, as YYYY-MM" })),
);
