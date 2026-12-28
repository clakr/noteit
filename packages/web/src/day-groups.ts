import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Order from "effect/Order";

interface DayEntry {
  readonly projectId: string;
  readonly projectName: string;
  readonly at: DateTime.Utc;
}

export interface ProjectGroup<E extends DayEntry> {
  readonly projectId: string;
  readonly projectName: string;
  readonly entries: ReadonlyArray<E>;
}

const newestFirst = <E extends DayEntry>(entries: ReadonlyArray<E>): Array<E> =>
  Arr.sort(entries, Order.flip(Order.mapInput(DateTime.Order, (entry: E) => entry.at)));

export const byProject = <E extends DayEntry>(
  entries: ReadonlyArray<E>,
): Array<ProjectGroup<E>> => {
  const groups = new Map<string, Array<E>>();
  for (const entry of newestFirst(entries)) {
    groups.set(entry.projectId, [...(groups.get(entry.projectId) ?? []), entry]);
  }
  return Array.from(groups.values(), (grouped) => ({
    projectId: grouped[0]?.projectId ?? "",
    projectName: grouped[0]?.projectName ?? "",
    entries: grouped,
  }));
};
