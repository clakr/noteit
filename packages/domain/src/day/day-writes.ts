import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { currentSpace } from "../current-actor.context.ts";
import { type ProjectId, projectKey } from "../project/project.id.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { DayActivity, type DayWrites, NoDayWrites } from "./day-activity.view.ts";

export const localDayOf = (at: DateTime.DateTime, timeZone: DateTime.TimeZone): string =>
  DateTime.formatIsoDate(DateTime.setZone(at, timeZone));

export interface ProjectWrites {
  readonly projectId: ProjectId;
  readonly writes: DayWrites;
}

export const projectWritesReader = Effect.gen(function* () {
  const lists = yield* ProjectList;
  const days = yield* DayActivity;
  return Effect.fnUntraced(function* () {
    const spaceId = yield* currentSpace;
    const summaries = Option.match(yield* lists.get(spaceId).pipe(Effect.orDie), {
      onNone: () => [],
      onSome: (list) => list.projects,
    });
    return yield* Effect.forEach(
      summaries,
      ({ projectId }) =>
        Effect.map(
          days.get(projectKey(spaceId, projectId)).pipe(Effect.orDie),
          (writes): ProjectWrites => ({
            projectId,
            writes: Option.getOrElse(writes, () => NoDayWrites),
          }),
        ),
      { concurrency: "unbounded" },
    );
  });
});
