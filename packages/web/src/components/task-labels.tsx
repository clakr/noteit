import type { Label, LabelColour } from "@noteit/domain/label/label";
import { cn } from "cn";
import type { ReactElement } from "react";
import type { OutlineLabel } from "@/outline-labels.ts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ShownLabel = Omit<Label, "labelId">;

const dotColours = {
  grey: "bg-neutral-400 dark:bg-neutral-500",
  red: "bg-red-500",
  orange: "bg-orange-500",
  yellow: "bg-yellow-500",
  green: "bg-green-500",
  blue: "bg-blue-500",
  purple: "bg-purple-500",
  pink: "bg-pink-500",
} satisfies Record<LabelColour, string>;

export function LabelDot({ colour }: { colour: LabelColour }) {
  return (
    <span aria-hidden className="flex h-[1lh] shrink-0 items-center">
      <span className={cn("size-2 rounded-full", dotColours[colour])} />
    </span>
  );
}

const markClassName =
  "inline-flex min-w-0 gap-1.5 rounded-sm py-0.5 text-start text-xs text-muted-foreground";

function LabelList<L extends ShownLabel>({
  labels,
  trigger,
  toggleable,
  itemId,
}: {
  labels: ReadonlyArray<L>;
  itemId?: (label: L) => string;
  trigger: ReactElement;
  toggleable: boolean;
}) {
  if (labels.length === 0) return null;
  return (
    <ul aria-label="Labels" className="flex min-w-0 flex-wrap gap-x-3">
      {labels.map((label) => (
        <li key={label.name} id={itemId?.(label)} className="flex min-w-0">
          <Tooltip toggleable={toggleable}>
            <TooltipTrigger render={trigger}>
              <LabelDot colour={label.colour} />
              <span className="min-w-0 wrap-anywhere">{label.name}</span>
            </TooltipTrigger>
            <TooltipContent>
              {label.retired ? `${label.description} (retired)` : label.description}
            </TooltipContent>
          </Tooltip>
        </li>
      ))}
    </ul>
  );
}

export function TaskLabels({ labels }: { labels: ReadonlyArray<ShownLabel> }) {
  return (
    <LabelList
      labels={labels}
      toggleable
      trigger={
        <button
          type="button"
          className={cn(
            markClassName,
            "outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
          )}
        />
      }
    />
  );
}

export const idList = (ids: ReadonlyArray<string>): string | undefined =>
  ids.length === 0 ? undefined : ids.join(" ");

const rowLabelId = (rowId: string, label: OutlineLabel) => `${rowId}-label-${label.id}`;

export const rowLabelIds = (rowId: string, labels: ReadonlyArray<OutlineLabel>) =>
  labels.map((label) => rowLabelId(rowId, label));

export function RowLabels({
  rowId,
  labels,
}: {
  rowId: string;
  labels: ReadonlyArray<OutlineLabel>;
}) {
  return (
    <LabelList
      labels={labels}
      itemId={(label) => rowLabelId(rowId, label)}
      toggleable={false}
      trigger={<span className={cn(markClassName, "relative z-10")} />}
    />
  );
}
