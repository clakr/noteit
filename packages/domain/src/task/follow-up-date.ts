import * as Schema from "effect/Schema";
import { CalendarDay } from "../calendar-day.ts";

export const FollowUpDate = CalendarDay.pipe(Schema.brand("FollowUpDate")).annotate({
  description: "A day as YYYY-MM-DD, such as 2027-06-01.",
});
export type FollowUpDate = typeof FollowUpDate.Type;
