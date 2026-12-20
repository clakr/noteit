import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const IsoDate = /^\d{4}-\d{2}-\d{2}$/;

const isCalendarDay = (date: string): boolean =>
  Option.match(DateTime.make(date), {
    onNone: () => false,
    onSome: (day) => DateTime.formatIsoDateUtc(day) === date,
  });

export const CalendarDay = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(IsoDate),
    Schema.makeFilter(isCalendarDay, { expected: "a day that exists, as YYYY-MM-DD" }),
  ),
);
