import { LabelId } from "@noteit/domain/label/label.id";
import type { Outline } from "@noteit/domain/project/project-outline.query";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { type CalendarDay, calendarDayOf } from "./calendar-day.ts";
import { labelsOfTask, type OutlineLabel } from "./outline-labels.ts";
import type { OutlineTask } from "./task-order.ts";

const Sort = Schema.Literals(["can-move-now", "oldest", "newest"]);
type Sort = typeof Sort.Type;

const Show = Schema.Literals(["open", "not-started", "all"]);
type Show = typeof Show.Type;

const LabelChoice = Schema.Union([Schema.Literals(["any", "none"]), LabelId]);
type LabelChoice = typeof LabelChoice.Type;

export interface ProjectView {
  readonly sort: Sort;
  readonly show: Show;
  readonly label: LabelChoice;
}

export type TaskFilter = Pick<ProjectView, "show" | "label">;

export const defaultView = {
  sort: "can-move-now",
  show: "open",
  label: "any",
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

export const anyLabel = "Any label";
export const noLabels = "No labels";

const decodeSort = Schema.decodeUnknownOption(Sort);
const decodeShow = Schema.decodeUnknownOption(Show);
const decodeLabel = Schema.decodeUnknownOption(LabelChoice);

export const viewOf = (search: RawProjectSearch): ProjectView => ({
  sort: Option.getOrElse(decodeSort(search.sort), () => defaultView.sort),
  show: Option.getOrElse(decodeShow(search.show), () => defaultView.show),
  label: Option.getOrElse(decodeLabel(search.label), () => defaultView.label),
});

export const searchOf = ({ sort, show, label }: ProjectView): ProjectSearch => ({
  ...(sort === defaultView.sort ? {} : { sort }),
  ...(show === defaultView.show ? {} : { show }),
  ...(label === defaultView.label ? {} : { label }),
});

export const offeredLabels = ({
  labels,
  tasks,
}: Pick<typeof Outline.Type, "labels" | "tasks">): ReadonlyArray<OutlineLabel> => {
  const used = new Set(tasks.flatMap((task) => task.labels));
  return Arr.filter(labels, (label) => !label.retired || used.has(label.name));
};

export const withOfferedLabel = (
  offered: ReadonlyArray<OutlineLabel>,
  view: ProjectView,
): ProjectView => {
  const isOffered =
    view.label === "none" ? offered.length > 0 : Arr.some(offered, ({ id }) => id === view.label);
  return isOffered ? view : { ...view, label: defaultView.label };
};

const labelChoiceName = (
  labels: ReadonlyArray<OutlineLabel>,
  choice: LabelChoice,
): Option.Option<string> =>
  choice === "none"
    ? Option.some(noLabels)
    : Option.map(
        Arr.findFirst(labels, ({ id }) => id === choice),
        ({ name }) => name,
      );

export interface ActiveChoice {
  readonly option: keyof ProjectView;
  readonly text: string;
}

export const activeChoices = (
  labels: ReadonlyArray<OutlineLabel>,
  view: ProjectView,
): ReadonlyArray<ActiveChoice> => {
  const { sort, show, label } = searchOf(view);
  const named = (option: keyof ProjectView, text: Option.Option<string>) =>
    Option.map(text, (text): ActiveChoice => ({ option, text }));
  return Arr.getSomes([
    named(
      "sort",
      Option.map(Option.fromUndefinedOr(sort), (sort) => sortLabels[sort]),
    ),
    named(
      "show",
      Option.map(Option.fromUndefinedOr(show), (show) => showLabels[show]),
    ),
    named(
      "label",
      Option.flatMap(Option.fromUndefinedOr(label), (label) => labelChoiceName(labels, label)),
    ),
  ]);
};

export const isByDay = ({ sort }: ProjectView): boolean => sort !== defaultView.sort;

const shownStatuses: Readonly<Record<Show, ReadonlyArray<OutlineTask["status"]>>> = {
  open: ["open", "in progress"],
  "not-started": ["open"],
  all: ["open", "in progress", "completed"],
};

export const isShown = (labels: ReadonlyArray<OutlineLabel>, { show, label }: TaskFilter) => {
  const labelsOf = labelsOfTask(labels);
  const matchesLabel = (task: OutlineTask): boolean =>
    label === "any" ||
    (label === "none"
      ? task.labels.length === 0
      : Arr.some(labelsOf(task), ({ id }) => id === label));
  return (task: OutlineTask): boolean =>
    shownStatuses[show].includes(task.status) && matchesLabel(task);
};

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
  (shown: (task: OutlineTask) => boolean) =>
  (kept: CreatedGroups, group: CreatedGroup): CreatedGroups => {
    const tasks = Arr.filter(group.tasks, shown);
    if (!Arr.isArrayNonEmpty(tasks)) return kept;
    return group._tag === "Unknown"
      ? addToUnknownAtEnd(kept, tasks)
      : [...kept, { ...group, tasks }];
  };

const noGroups: CreatedGroups = [];

export const createdGroups = (
  { tasks: tasksInCreationOrder, labels }: typeof Outline.Type,
  view: ProjectView,
): CreatedGroups => {
  const groups = Arr.reduce(
    Arr.reduce(tasksInCreationOrder, noGroups, addToItsGroup),
    noGroups,
    withShownTasks(isShown(labels, view)),
  );
  return view.sort === "newest"
    ? Arr.reverse(groups).map((group) => ({ ...group, tasks: Arr.reverse(group.tasks) }))
    : groups;
};

export const collapseKeyOf = (group: CreatedGroup): string =>
  group._tag === "Known" ? group.day : "unknown";

export type EmptyReason =
  | "nothing yet"
  | "no label matches"
  | "none left to start"
  | "all completed"
  | "no tasks";

export const emptyReason = (
  { sections, tasks, labels }: typeof Outline.Type,
  view: ProjectView,
): EmptyReason | undefined => {
  if (sections.length === 0 && tasks.length === 0) return "nothing yet";
  if (Arr.some(tasks, isShown(labels, view))) return undefined;
  if (Arr.some(tasks, isShown(labels, { ...view, label: "any" }))) return "no label matches";
  if (view.show === "not-started") return "none left to start";
  if (!isByDay(view) && sections.length > 0) return undefined;
  return tasks.length === 0 ? "no tasks" : "all completed";
};
