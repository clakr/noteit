import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const IsoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Whether a YYYY-MM-DD string names a day that exists, such as not the 31st of February. */
const isCalendarDay = (date: string): boolean =>
  Option.match(DateTime.make(date), {
    onNone: () => false,
    onSome: (day) => DateTime.formatIsoDateUtc(day) === date,
  });

/**
 * The day to chase a wait, as YYYY-MM-DD with no time or zone. It is stored
 * and shown in queries; nothing reminds anyone of it.
 */
export const FollowUpDate = Schema.String.pipe(
  Schema.check(
    Schema.isPattern(IsoDate),
    Schema.makeFilter(isCalendarDay, { expected: "a day that exists, as YYYY-MM-DD" }),
  ),
  Schema.brand("FollowUpDate"),
).annotate({ description: "A day as YYYY-MM-DD, such as 2027-06-01." });
export type FollowUpDate = typeof FollowUpDate.Type;
