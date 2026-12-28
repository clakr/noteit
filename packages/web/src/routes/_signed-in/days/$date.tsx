import type { TaskStatus } from "@noteit/domain/task/task-status";
import { IconCircleCheck, IconCirclePlus, IconNote, type Icon } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import type { ReactNode } from "react";
import { dayPageTitle, parseCalendarDay } from "@/calendar-day.ts";
import { Markdown } from "@/components/markdown.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { byProject } from "@/day-groups.ts";
import { projectLink, taskLink } from "@/links.ts";
import { browserTimeZone } from "@/local-time.ts";
import { day } from "@/queries.ts";

export const Route = createFileRoute("/_signed-in/days/$date")({
  component: Day,
});

interface Entry {
  readonly taskId: string;
  readonly title: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly at: DateTime.Utc;
}

function Day() {
  const { date } = Route.useParams();
  const on = Option.getOrUndefined(parseCalendarDay(date));
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-lg font-medium">{dayPageTitle(date)}</h1>
      {on !== undefined && <DayEntries on={on} />}
    </div>
  );
}

function DayEntries({ on }: { on: string }) {
  const { reads } = Route.useRouteContext();
  const timeZone = browserTimeZone();
  const entries = useQuery(day(reads, on, timeZone));
  if (entries.isPending)
    return (
      <div aria-label="Loading day" className="flex flex-col gap-2">
        <Skeleton className="h-6" />
        <Skeleton className="h-6" />
        <Skeleton className="h-6" />
      </div>
    );
  if (entries.isError)
    return <ReadError error={entries.error} onRetry={() => void entries.refetch()} />;
  const { tasksCreated, tasksCompleted, notesAdded } = entries.data;
  if (tasksCreated.length + tasksCompleted.length + notesAdded.length === 0)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Nothing happened on this day</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  const clock = new Intl.DateTimeFormat(navigator.language, {
    timeStyle: "short",
    timeZone: DateTime.zoneToString(timeZone),
  });
  const timeOf = (entry: Entry) => (
    <time
      dateTime={DateTime.formatIso(entry.at)}
      className="ms-auto shrink-0 text-xs text-muted-foreground tabular-nums"
    >
      {clock.format(DateTime.toEpochMillis(entry.at))}
    </time>
  );
  const withStatus = (entry: Entry & { readonly status: TaskStatus }) => (
    <div className="flex items-center gap-2">
      <StatusIcon status={entry.status} />
      <TaskTitle entry={entry} />
      {timeOf(entry)}
    </div>
  );
  return (
    <>
      <DaySection id="created" Icon={IconCirclePlus} name="Created" entries={tasksCreated}>
        {withStatus}
      </DaySection>
      <DaySection id="completed" Icon={IconCircleCheck} name="Completed" entries={tasksCompleted}>
        {withStatus}
      </DaySection>
      <DaySection id="notes" Icon={IconNote} name="Notes" entries={notesAdded}>
        {(entry) => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <TaskTitle entry={entry} />
              {timeOf(entry)}
            </div>
            <Markdown source={entry.body} />
          </div>
        )}
      </DaySection>
    </>
  );
}

function TaskTitle({ entry }: { entry: Entry }) {
  return (
    <Link {...taskLink(entry)} className="truncate text-sm underline-offset-4 hover:underline">
      {entry.title}
    </Link>
  );
}

function DaySection<E extends Entry>({
  id,
  Icon,
  name,
  entries,
  children,
}: {
  id: string;
  Icon: Icon;
  name: string;
  entries: ReadonlyArray<E>;
  children: (entry: E) => ReactNode;
}) {
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Icon aria-hidden className="size-4" />
        {name}
        <span aria-hidden="true"> · {entries.length}</span>
      </h2>
      {byProject(entries).map((group) => (
        <div key={group.projectId} className="flex flex-col gap-1.5">
          <h3 className="text-xs font-medium text-muted-foreground">
            <Link
              {...projectLink({ projectId: group.projectId, name: group.projectName })}
              className="underline-offset-4 hover:underline"
            >
              {group.projectName}
            </Link>
          </h3>
          <ul aria-label={group.projectName} className="flex flex-col gap-2">
            {group.entries.map((entry) => (
              <li key={`${entry.taskId}-${DateTime.toEpochMillis(entry.at)}`}>{children(entry)}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
