import type { Outline } from "@noteit/domain/project/project-outline.query";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { type CalendarDay, calendarDayOf } from "./calendar-day.ts";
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

export type CreatedGroup =
  | {
      readonly _tag: "Known";
      readonly day: CalendarDay;
      readonly tasks: Arr.NonEmptyReadonlyArray<OutlineTask>;
    }
  | { readonly _tag: "Unknown"; readonly tasks: Arr.NonEmptyReadonlyArray<OutlineTask> };

type CreatedGroups = ReadonlyArray<CreatedGroup>;

const addToDay = (groups: CreatedGroups, day: CalendarDay, task: OutlineTask): CreatedGroups => {
  const isSameDay = (group: CreatedGroup) => group._tag === "Known" && group.day === day;
  return Arr.some(groups, isSameDay)
    ? groups.map((group) =>
        isSameDay(group) ? { ...group, tasks: Arr.append(group.tasks, task) } : group,
      )
    : [...groups, { _tag: "Known", day, tasks: [task] }];
};

const addToUnknownAtEnd = (
  groups: CreatedGroups,
  tasks: Arr.NonEmptyReadonlyArray<OutlineTask>,
): CreatedGroups => {
  const last = groups.at(-1);
  return last?._tag === "Unknown"
    ? [...groups.slice(0, -1), { ...last, tasks: Arr.appendAll(last.tasks, tasks) }]
    : [...groups, { _tag: "Unknown", tasks }];
};

const addToItsGroup = (groups: CreatedGroups, task: OutlineTask): CreatedGroups =>
  task.createdAt === null
    ? addToUnknownAtEnd(groups, [task])
    : addToDay(groups, calendarDayOf(task.createdAt), task);

const withShownTasks =
  (show: Show) =>
  (kept: CreatedGroups, group: CreatedGroup): CreatedGroups => {
    const tasks = Arr.filter(group.tasks, isShown(show));
    if (!Arr.isArrayNonEmpty(tasks)) return kept;
    return group._tag === "Unknown"
      ? addToUnknownAtEnd(kept, tasks)
      : [...kept, { ...group, tasks }];
  };

const noGroups: CreatedGroups = [];

export const createdGroups = (
  tasksInCreationOrder: ReadonlyArray<OutlineTask>,
  { sort, show }: ProjectView,
): CreatedGroups => {
  const groups = Arr.reduce(
    Arr.reduce(tasksInCreationOrder, noGroups, addToItsGroup),
    noGroups,
    withShownTasks(show),
  );
  return sort === "newest"
    ? Arr.reverse(groups).map((group) => ({ ...group, tasks: Arr.reverse(group.tasks) }))
    : groups;
};

export const collapseKeyOf = (group: CreatedGroup): string =>
  group._tag === "Known" ? group.day : "unknown";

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
