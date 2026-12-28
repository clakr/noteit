import * as Schema from "effect/Schema";
import { CalendarDay } from "./calendar-day.ts";

const IsoMonth = /^\d{4}-\d{2}$/;
const expected = "a month that exists, as YYYY-MM";

const isCalendarMonth = (month: string): boolean => Schema.is(CalendarDay)(`${month}-01`);

export const CalendarMonth = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(IsoMonth, { expected }),
    Schema.makeFilter(isCalendarMonth, { expected }),
  ),
);
