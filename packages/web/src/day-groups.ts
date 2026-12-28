import type { DayTask } from "@noteit/domain/day/day.query";
import type { ProjectId } from "@noteit/domain/project/project.id";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Order from "effect/Order";

export type DayEntry = typeof DayTask.Type;

export interface ProjectGroup<E extends DayEntry> {
  readonly projectId: ProjectId;
  readonly projectName: string;
  readonly entries: Arr.NonEmptyReadonlyArray<E>;
}

const newestFirst = <E extends DayEntry>(entries: ReadonlyArray<E>): Array<E> =>
  Arr.sort(entries, Order.flip(Order.mapInput(DateTime.Order, (entry: E) => entry.at)));

export const byProject = <E extends DayEntry>(entries: ReadonlyArray<E>): Array<ProjectGroup<E>> =>
  Object.values(Arr.groupBy(newestFirst(entries), (entry): string => entry.projectId)).map(
    (grouped) => {
      const { projectId, projectName } = Arr.headNonEmpty(grouped);
      return { projectId, projectName, entries: grouped };
    },
  );
