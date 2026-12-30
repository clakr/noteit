import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import type { ActivityLine } from "@/activity.ts";
import { fullDateOf, relativeTime } from "@/components/entry-time.tsx";
import { TimeTooltip } from "@/components/time-tooltip.tsx";
import { TimelineTime } from "@/components/ui/timeline";

export function EntryTimes({ line, now }: { line: ActivityLine; now: number }) {
  const { at } = line.entry;
  return (
    <span
      data-slot="entry-times"
      className="flex shrink-0 items-baseline gap-x-1.5 text-xs text-muted-foreground"
    >
      <TimeTooltip tip={fullDateOf(at)}>
        <TimelineTime dateTime={DateTime.formatIso(at)}>{relativeTime(at, now)}</TimelineTime>
      </TimeTooltip>
      {Option.match(Option.fromNullishOr(line.note?.editedAt), {
        onNone: () => null,
        onSome: (edited) => (
          <>
            <span aria-hidden>·</span>
            <TimeTooltip tip={fullDateOf(edited)}>
              <span>
                edited{" "}
                <time dateTime={DateTime.formatIso(edited)}>{relativeTime(edited, now)}</time>
              </span>
            </TimeTooltip>
          </>
        ),
      })}
    </span>
  );
}
