import type { Outline } from "@noteit/domain/project/project-outline.query";
import { Link } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import { useMemo } from "react";
import { createdDateOf, relativeTime, useNow } from "@/components/entry-time.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { TaskMarker, TaskTitle } from "@/components/task-title.tsx";
import { TimeTooltip } from "@/components/time-tooltip.tsx";
import { taskLink } from "@/links.ts";
import { byCreation, type ProjectView } from "@/project-view.ts";
import { type BlockedOrWaiting, blockedOrWaiting, type OutlineTask } from "@/task-order.ts";

function TaskRow({
  task,
  section,
  parent,
  marker,
  now,
}: {
  task: OutlineTask;
  section: string | undefined;
  parent: string | undefined;
  marker: BlockedOrWaiting | undefined;
  now: number;
}) {
  return (
    <li className="relative flex items-start gap-2 rounded-md px-2 py-1.5 text-sm focus-within:bg-muted hover:bg-muted">
      <span className="flex h-5 shrink-0 items-center">
        <StatusIcon status={task.status} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-start gap-2">
          <Link
            {...taskLink({ taskId: task.id, title: task.title })}
            className="min-w-0 rounded-sm outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/50"
          >
            <TaskTitle status={task.status}>{task.title}</TaskTitle>
          </Link>
          {marker !== undefined && (
            <span className="flex h-5 shrink-0 items-center">
              <TaskMarker marker={marker} />
            </span>
          )}
        </div>
        {(section !== undefined || parent !== undefined) && (
          <p className="flex flex-wrap gap-x-1.5 text-xs text-muted-foreground">
            {section !== undefined && <span className="min-w-0 wrap-anywhere">{section}</span>}
            {section !== undefined && parent !== undefined && <span aria-hidden>·</span>}
            {parent !== undefined && (
              <span className="min-w-0 wrap-anywhere">{`Subtask of ${parent}`}</span>
            )}
          </p>
        )}
      </div>
      {task.createdAt !== null && (
        <span className="relative z-10 flex h-5 shrink-0 items-center text-xs text-muted-foreground">
          <TimeTooltip tip={relativeTime(task.createdAt, now)}>
            <time dateTime={DateTime.formatIso(task.createdAt)}>
              {`Created ${createdDateOf(task.createdAt)}`}
            </time>
          </TimeTooltip>
        </span>
      )}
    </li>
  );
}

export function TaskList({ outline, view }: { outline: typeof Outline.Type; view: ProjectView }) {
  const now = useNow();
  const { sections, tasks } = outline;
  const markerOf = useMemo(() => blockedOrWaiting(tasks), [tasks]);
  const sectionNames = useMemo(
    () => new Map(sections.map(({ id, name }) => [id, name])),
    [sections],
  );
  const titles = useMemo(() => new Map(tasks.map(({ id, title }) => [id, title])), [tasks]);
  return (
    <ol aria-label={`${outline.project.name} tasks`} className="flex flex-col">
      {byCreation(tasks, view).map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          section={task.sectionId === null ? undefined : sectionNames.get(task.sectionId)}
          parent={task.parentId === null ? undefined : titles.get(task.parentId)}
          marker={markerOf(task)}
          now={now}
        />
      ))}
    </ol>
  );
}
