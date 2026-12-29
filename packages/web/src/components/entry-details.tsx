import type { SourceKind } from "@noteit/domain/source/source-kind";
import {
  IconArrowForwardUp,
  IconBrandWhatsapp,
  IconSparkles,
  IconTerminal2,
  IconUsersGroup,
  type TablerIcon,
} from "@tabler/icons-react";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import type { ReactElement } from "react";
import {
  type ActivityLine,
  actorName,
  citedRangeFormat,
  citedRangeOf,
  type Entry,
} from "@/activity.ts";
import { exactTime, relativeTime } from "@/components/entry-time.tsx";
import { TimelineTime } from "@/components/ui/timeline";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const kinds = {
  whatsapp: { Icon: IconBrandWhatsapp, label: "WhatsApp" },
  meeting: { Icon: IconUsersGroup, label: "Meeting" },
  session: { Icon: IconTerminal2, label: "Session" },
  agent: { Icon: IconSparkles, label: "Agent" },
  relayed: { Icon: IconArrowForwardUp, label: "Relayed" },
} satisfies Record<SourceKind["_tag"], { readonly Icon: TablerIcon; readonly label: string }>;

const citedRanges = new Intl.DateTimeFormat(undefined, citedRangeFormat);

function KindIcon({ source }: { source: Entry["source"] }) {
  if (source?._tag !== "Cited") return null;
  const { Icon } = kinds[source.kind._tag];
  return <Icon aria-hidden className="size-3 shrink-0" />;
}

function SourceLine({ source }: { source: Entry["source"] }): ReactElement | null {
  switch (source?._tag) {
    case undefined:
    case "Missing":
      return null;
    case "Relayed":
      return <p>{source.text}</p>;
    case "Cited": {
      const { Icon, label } = kinds[source.kind._tag];
      return (
        <>
          <p className="flex items-center gap-1">
            <Icon aria-hidden className="size-3 shrink-0" />
            <span className="sr-only">{label}: </span>
            {source.name}
          </p>
          {Option.match(citedRangeOf(source, citedRanges), {
            onNone: () => null,
            onSome: (range) => <p>{range}</p>,
          })}
        </>
      );
    }
  }
}

function TimeAt({ at, text }: { at: DateTime.Utc; text: string }) {
  return <time dateTime={DateTime.formatIso(at)}>{text}</time>;
}

function DetailsCard({
  line,
  editedAt,
}: {
  line: ActivityLine;
  editedAt: Option.Option<DateTime.Utc>;
}) {
  return (
    <TooltipContent className="max-w-sm flex-col items-start gap-1 px-3 py-2">
      <p>{actorName(line.entry.actor)}</p>
      <SourceLine source={line.entry.source} />
      <p>
        <TimeAt at={line.entry.at} text={exactTime(line.entry.at)} />
      </p>
      {Option.match(editedAt, {
        onNone: () => null,
        onSome: (edited) => (
          <p>
            Edited <TimeAt at={edited} text={exactTime(edited)} />
          </p>
        ),
      })}
    </TooltipContent>
  );
}

export function EntryDetails({ line, now }: { line: ActivityLine; now: number }) {
  const { at } = line.entry;
  const editedAt = Option.fromNullishOr(line.note?.editedAt);
  return (
    <div
      data-slot="entry-details"
      className="col-start-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
    >
      <Tooltip toggleable>
        <TooltipTrigger
          render={
            <button
              type="button"
              className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          }
        >
          <TimelineTime dateTime={DateTime.formatIso(at)}>{relativeTime(at, now)}</TimelineTime>
        </TooltipTrigger>
        <DetailsCard line={line} editedAt={editedAt} />
      </Tooltip>
      <KindIcon source={line.entry.source} />
      {Option.match(editedAt, {
        onNone: () => null,
        onSome: (edited) => (
          <>
            <span aria-hidden>·</span>
            <span>
              edited <TimeAt at={edited} text={relativeTime(edited, now)} />
            </span>
          </>
        ),
      })}
    </div>
  );
}
