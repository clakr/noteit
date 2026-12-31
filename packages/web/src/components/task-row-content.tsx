import type { TaskStatus } from "@noteit/domain/task/task-status";
import { RowLabels, rowLabelIds } from "@/components/task-labels.tsx";
import { TaskMarker, TaskTitle } from "@/components/task-title.tsx";
import type { OutlineLabel } from "@/outline-labels.ts";
import type { BlockedOrWaiting } from "@/task-order.ts";

const titleId = (rowId: string) => `${rowId}-title`;
const markerId = (rowId: string) => `${rowId}-marker`;

interface RowMarks {
  readonly marker: BlockedOrWaiting | undefined;
  readonly labels: ReadonlyArray<OutlineLabel>;
}

export const rowPartIds = (rowId: string, { marker, labels }: RowMarks) => ({
  title: titleId(rowId),
  marker: marker === undefined ? [] : [markerId(rowId)],
  labels: rowLabelIds(rowId, labels),
});

export const idList = (ids: ReadonlyArray<string>): string | undefined =>
  ids.length === 0 ? undefined : ids.join(" ");

export function TaskRowContent({
  rowId,
  title,
  status,
  muted = false,
  marker,
  labels,
}: RowMarks & {
  rowId: string;
  title: string;
  status: TaskStatus;
  muted?: boolean;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3">
      <span className="flex min-w-0 items-start gap-2">
        <span id={titleId(rowId)} className="min-w-0">
          <TaskTitle status={status} muted={muted}>
            {title}
          </TaskTitle>
        </span>
        {marker !== undefined && (
          <span id={markerId(rowId)} className="flex h-5 shrink-0 items-center">
            <TaskMarker marker={marker} />
          </span>
        )}
      </span>
      <RowLabels rowId={rowId} labels={labels} />
    </span>
  );
}
