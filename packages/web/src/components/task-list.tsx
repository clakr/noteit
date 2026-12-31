import type { Outline } from "@noteit/domain/project/project-outline.query";
import { IconChevronRight } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import * as Arr from "effect/Array";
import { type ReactNode, useId, useMemo } from "react";
import { ageOfCalendarDay, calendarDayToday, formatCalendarDay } from "@/calendar-day.ts";
import { useNow } from "@/components/entry-time.tsx";
import { idList, RowLabels, rowLabelIds } from "@/components/task-labels.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { TaskMarker, TaskTitle } from "@/components/task-title.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { taskLink } from "@/links.ts";
import { labelsOfTask, type OutlineLabel } from "@/outline-labels.ts";
import { collapseKeyOf, createdGroups, type ProjectView } from "@/project-view.ts";
import { type BlockedOrWaiting, blockedOrWaiting, type OutlineTask } from "@/task-order.ts";

function TaskRow({
  task,
  section,
  parent,
  marker,
  labels,
}: {
  task: OutlineTask;
  section: string | undefined;
  parent: string | undefined;
  marker: BlockedOrWaiting | undefined;
  labels: ReadonlyArray<OutlineLabel>;
}) {
  const rowId = useId();
  const titleId = `${rowId}-title`;
  const markerId = `${rowId}-marker`;
  return (
    <li className="relative flex items-start gap-2 rounded-md px-2 py-1.5 text-sm focus-within:bg-muted hover:bg-muted">
      <span className="flex h-5 shrink-0 items-center">
        <StatusIcon status={task.status} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          {...taskLink({ taskId: task.id, title: task.title })}
          aria-labelledby={titleId}
          aria-describedby={idList([
            ...(marker === undefined ? [] : [markerId]),
            ...rowLabelIds(rowId, labels),
          ])}
          className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 rounded-sm outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/50"
        >
          <span className="flex min-w-0 items-start gap-2">
            <span id={titleId} className="min-w-0">
              <TaskTitle status={task.status}>{task.title}</TaskTitle>
            </span>
            {marker !== undefined && (
              <span id={markerId} className="flex h-5 shrink-0 items-center">
                <TaskMarker marker={marker} />
              </span>
            )}
          </span>
          <RowLabels rowId={rowId} labels={labels} />
        </Link>
        {(section !== undefined || parent !== undefined) && (
          <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
            {section !== undefined && <span className="min-w-0 wrap-anywhere">{section}</span>}
            {parent !== undefined && (
              <span className="min-w-0 wrap-anywhere">{`Subtask of ${parent}`}</span>
            )}
          </p>
        )}
      </div>
    </li>
  );
}

function DayGroup({
  heading,
  age,
  expanded,
  onExpandedChange,
  children,
}: {
  heading: string;
  age: string | undefined;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <Collapsible open={expanded} onOpenChange={onExpandedChange}>
      <h2 id={headingId} className="text-sm">
        <CollapsibleTrigger className="flex w-full items-start gap-2 rounded-md px-2 py-1 text-start outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 [&[data-open]>svg]:rotate-90">
          <IconChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 transition-transform" />
          <span className="min-w-0 flex-1 overflow-hidden">
            <span className="-ms-4 flex flex-wrap">
              <span className="ps-4 font-medium">{heading}</span>
              {age !== undefined && (
                <>
                  {" "}
                  <span className="relative ps-4 text-muted-foreground">
                    <span aria-hidden className="absolute start-1.5">
                      ·{" "}
                    </span>
                    {age}
                  </span>
                </>
              )}
            </span>
          </span>
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent>
        <ol aria-labelledby={headingId} className="flex flex-col ps-4">
          {children}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function TaskList({
  outline,
  view,
  collapsedDays,
  onCollapsedDaysChange,
}: {
  outline: typeof Outline.Type;
  view: ProjectView;
  collapsedDays: ReadonlyArray<string>;
  onCollapsedDaysChange: (collapsedDays: string[]) => void;
}) {
  const today = calendarDayToday(useNow());
  const { sections, tasks, labels } = outline;
  const markerOf = useMemo(() => blockedOrWaiting(tasks), [tasks]);
  const labelsOf = useMemo(() => labelsOfTask(labels), [labels]);
  const sectionNames = useMemo(
    () => new Map(sections.map(({ id, name }) => [id, name])),
    [sections],
  );
  const titles = useMemo(() => new Map(tasks.map(({ id, title }) => [id, title])), [tasks]);
  return (
    <div className="flex flex-col gap-8">
      {createdGroups(outline, view).map((group) => {
        const collapseKey = collapseKeyOf(group);
        return (
          <DayGroup
            key={group._tag === "Known" ? group.day : Arr.headNonEmpty(group.tasks).id}
            heading={group._tag === "Known" ? formatCalendarDay(group.day) : "Date not known yet"}
            age={group._tag === "Known" ? ageOfCalendarDay(group.day, today) : undefined}
            expanded={!collapsedDays.includes(collapseKey)}
            onExpandedChange={(expanded) =>
              onCollapsedDaysChange(
                expanded
                  ? collapsedDays.filter((collapsed) => collapsed !== collapseKey)
                  : [...collapsedDays, collapseKey],
              )
            }
          >
            {group.tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                section={task.sectionId === null ? undefined : sectionNames.get(task.sectionId)}
                parent={task.parentId === null ? undefined : titles.get(task.parentId)}
                marker={markerOf(task)}
                labels={labelsOf(task)}
              />
            ))}
          </DayGroup>
        );
      })}
    </div>
  );
}
