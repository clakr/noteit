import * as Domain from "@alchemy.run/domain";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Order from "effect/Order";
import * as Schema from "effect/Schema";
import { CalendarDay } from "../calendar-day.ts";
import { CalendarMonth } from "../calendar-month.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { Session } from "../session.middleware.ts";
import { TimeZone } from "../time-zone.ts";
import { toolDescription } from "../tool-description.ts";
import { DayActivity } from "./day-activity.view.ts";
import { localTimeOf, projectWritesReader } from "./day-writes.ts";

export class ActiveDays extends Domain.Query(
  "ActiveDays",
  {
    input: {
      month: CalendarMonth.annotateKey({ description: "The month, as YYYY-MM." }),
      timeZone: TimeZone.annotateKey({
        description:
          "The user's IANA timezone, such as Europe/Berlin: each day runs from midnight to midnight there.",
      }),
    },
    success: Schema.Struct({ days: Schema.Array(CalendarDay) }),
    waitsFor: [DayActivity, ProjectList],
    middleware: [Session],
  },
  {
    description: toolDescription(
      "The days of a month that have anything in Day, across all your projects: a task created, a task completed or a note added. " +
        "Each day runs from midnight to midnight in timeZone; nothing stores the user's timezone, so pass it. " +
        "It answers { days }, ascending YYYY-MM-DD.",
      "activity",
      { month: "<YYYY-MM>", timeZone: "<IANA timezone, such as Europe/Berlin>" },
    ),
  },
) {}

export const ActiveDaysLive = ActiveDays.toLayer(
  Effect.gen(function* () {
    const readProjectWrites = yield* projectWritesReader;
    return Effect.fn(function* ({ month, timeZone }) {
      const monthStart = DateTime.makeUnsafe(`${month}-01`);
      const inMonth = (local: DateTime.Zoned) =>
        DateTime.getPart(local, "year") === DateTime.getPartUtc(monthStart, "year") &&
        DateTime.getPart(local, "month") === DateTime.getPartUtc(monthStart, "month");
      const localTimes = (yield* readProjectWrites())
        .flatMap(({ writes }) => [
          ...writes.tasksCreated,
          ...writes.tasksCompleted,
          ...writes.notesAdded,
        ])
        .map(({ at }) => localTimeOf(at, timeZone))
        .filter(inMonth);
      return { days: Arr.sort(Arr.dedupe(localTimes.map(DateTime.formatIsoDate)), Order.String) };
    });
  }),
);
