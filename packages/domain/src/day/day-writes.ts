import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { CalendarDay } from "../calendar-day.ts";
import { currentSpace } from "../current-actor.context.ts";
import { type ProjectId, projectKey } from "../project/project.id.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { DayActivity, type DayWrites, NoDayWrites } from "./day-activity.view.ts";

type CalendarDay = typeof CalendarDay.Type;

export const localTimeOf = (at: DateTime.DateTime, timeZone: DateTime.TimeZone): DateTime.Zoned =>
  DateTime.setZone(at, timeZone);

export const localDayOf = (at: DateTime.DateTime, timeZone: DateTime.TimeZone): CalendarDay =>
  DateTime.formatIsoDate(localTimeOf(at, timeZone));

export interface ProjectWrites {
  readonly projectId: ProjectId;
  readonly writes: DayWrites;
}

export const projectWritesReader = Effect.gen(function* () {
  const projectLists = yield* ProjectList;
  const projectHistories = yield* DayActivity;
  return Effect.fnUntraced(function* () {
    const spaceId = yield* currentSpace;
    const summaries = Option.match(yield* projectLists.get(spaceId).pipe(Effect.orDie), {
      onNone: () => [],
      onSome: (list) => list.projects,
    });
    return yield* Effect.forEach(
      summaries,
      ({ projectId }) =>
        Effect.map(
          projectHistories.get(projectKey(spaceId, projectId)).pipe(Effect.orDie),
          (writes): ProjectWrites => ({
            projectId,
            writes: Option.getOrElse(writes, () => NoDayWrites),
          }),
        ),
      { concurrency: "unbounded" },
    );
  });
});
