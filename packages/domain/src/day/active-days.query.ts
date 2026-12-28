import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CalendarDay } from "../calendar-day.ts";
import { CalendarMonth } from "../calendar-month.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { Session } from "../session.middleware.ts";
import { TimeZone } from "../time-zone.ts";
import { toolDescription } from "../tool-description.ts";
import { DayActivity } from "./day-activity.view.ts";
import { localDayOf, projectWritesReader } from "./day-writes.ts";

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
      { month: "<YYYY-MM>", timeZone: "<IANA timezone, such as Europe/Berlin>" },
    ),
  },
) {}

export const ActiveDaysLive = ActiveDays.toLayer(
  Effect.gen(function* () {
    const readProjectWrites = yield* projectWritesReader;
    return Effect.fn(function* ({ month, timeZone }) {
      const days = new Set(
        (yield* readProjectWrites())
          .flatMap(({ writes }) => [
            ...writes.tasksCreated,
            ...writes.tasksCompleted,
            ...writes.notesAdded,
          ])
          .map(({ at }) => localDayOf(at, timeZone))
          .filter((day) => day.startsWith(`${month}-`)),
      );
      return { days: [...days].toSorted() };
    });
  }),
);
