import type { Outline } from "@noteit/domain/project/project-outline.query";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { calendarDayOf } from "./calendar-day.ts";
import type { OutlineTask } from "./task-order.ts";

const Sort = Schema.Literals(["can-move-now", "oldest", "newest"]);
type Sort = typeof Sort.Type;

const Show = Schema.Literals(["open", "not-started", "all"]);
export type Show = typeof Show.Type;

export interface ProjectView {
  readonly sort: Sort;
  readonly show: Show;
}

export const defaultView = {
  sort: "can-move-now",
  show: "open",
} as const satisfies ProjectView;

export type ProjectSearch = {
  readonly [K in keyof ProjectView]?: Exclude<ProjectView[K], (typeof defaultView)[K]>;
};

export type RawProjectSearch = { readonly [K in keyof ProjectView]?: unknown };

export const sortLabels: Readonly<Record<Sort, string>> = {
  "can-move-now": "What can move now",
  oldest: "Created: oldest first",
  newest: "Created: newest first",
};

export const showLabels: Readonly<Record<Show, string>> = {
  open: "Open tasks",
  "not-started": "Not started",
  all: "All tasks",
};

const decodeSort = Schema.decodeUnknownOption(Sort);
const decodeShow = Schema.decodeUnknownOption(Show);

export const viewOf = (search: RawProjectSearch): ProjectView => ({
  sort: Option.getOrElse(decodeSort(search.sort), () => defaultView.sort),
  show: Option.getOrElse(decodeShow(search.show), () => defaultView.show),
});

export const searchOf = ({ sort, show }: ProjectView): ProjectSearch => ({
  ...(sort === defaultView.sort ? {} : { sort }),
  ...(show === defaultView.show ? {} : { show }),
});

export const activeChoices = (view: ProjectView): ReadonlyArray<string> => {
  const { sort, show } = searchOf(view);
  return [
    ...(sort === undefined ? [] : [sortLabels[sort]]),
    ...(show === undefined ? [] : [showLabels[show]]),
  ];
};

export const isByDay = ({ sort }: ProjectView): boolean => sort !== defaultView.sort;

const shownStatuses: Readonly<Record<Show, ReadonlyArray<OutlineTask["status"]>>> = {
  open: ["open", "in progress"],
  "not-started": ["open"],
  all: ["open", "in progress", "completed"],
};

export const isShown =
  (show: Show) =>
  (task: OutlineTask): boolean =>
    shownStatuses[show].includes(task.status);

export interface CreatedDay {
  readonly key: string;
  readonly day: string | undefined;
  readonly tasks: ReadonlyArray<OutlineTask>;
}

const withTask = (
  days: ReadonlyArray<CreatedDay>,
  task: OutlineTask,
): ReadonlyArray<CreatedDay> => {
  const day = task.createdAt === null ? undefined : calendarDayOf(task.createdAt);
  const previous = days.at(-1);
  const unknownKey =
    previous?.day === undefined ? (previous?.key ?? "unknown") : `after ${previous.day}`;
  const key = day ?? unknownKey;
  return days.some((each) => each.key === key)
    ? days.map((each) => (each.key === key ? { ...each, tasks: [...each.tasks, task] } : each))
    : [...days, { key, day, tasks: [task] }];
};

export const createdDays = (
  tasksInCreationOrder: ReadonlyArray<OutlineTask>,
  { sort, show }: ProjectView,
): ReadonlyArray<CreatedDay> => {
  const days = Arr.reduce(
    Arr.filter(tasksInCreationOrder, isShown(show)),
    Arr.empty<CreatedDay>(),
    withTask,
  );
  return sort === "newest"
    ? Arr.reverse(days).map((each) => ({ ...each, tasks: Arr.reverse(each.tasks) }))
    : days;
};

export type EmptyReason = "nothing yet" | "none left to start" | "all completed" | "no tasks";

export const emptyReason = (
  { sections, tasks }: typeof Outline.Type,
  view: ProjectView,
): EmptyReason | undefined => {
  if (sections.length === 0 && tasks.length === 0) return "nothing yet";
  if (Arr.some(tasks, isShown(view.show))) return undefined;
  if (view.show === "not-started") return "none left to start";
  if (!isByDay(view) && sections.length > 0) return undefined;
  return tasks.length === 0 ? "no tasks" : "all completed";
};
