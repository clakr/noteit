import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import type { ReactElement } from "react";
import type { ActivityLine } from "@/activity.ts";
import { fullDateOf, relativeTime } from "@/components/entry-time.tsx";
import { TimelineTime } from "@/components/ui/timeline";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

function FullDateTooltip({ at, children }: { at: DateTime.Utc; children: ReactElement }) {
  return (
    <Tooltip toggleable>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{fullDateOf(at)}</TooltipContent>
    </Tooltip>
  );
}

export function EntryTimes({ line, now }: { line: ActivityLine; now: number }) {
  const { at } = line.entry;
  return (
    <span
      data-slot="entry-times"
      className="flex shrink-0 items-baseline gap-x-1.5 text-xs text-muted-foreground"
    >
      <FullDateTooltip at={at}>
        <TimelineTime dateTime={DateTime.formatIso(at)}>{relativeTime(at, now)}</TimelineTime>
      </FullDateTooltip>
      {Option.match(Option.fromNullishOr(line.note?.editedAt), {
        onNone: () => null,
        onSome: (edited) => (
          <>
            <span aria-hidden>·</span>
            <FullDateTooltip at={edited}>
              <span>
                edited{" "}
                <time dateTime={DateTime.formatIso(edited)}>{relativeTime(edited, now)}</time>
              </span>
            </FullDateTooltip>
          </>
        ),
      })}
    </span>
  );
}
