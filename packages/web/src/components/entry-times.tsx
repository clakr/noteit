import type { SourceKind } from "@noteit/domain/source/source-kind";
import {
  IconArrowForwardUp,
  IconBrandClaude,
  IconBrandGithubCopilot,
  IconBrandWhatsapp,
  IconClock,
  IconMessages,
  IconPencil,
  IconRobot,
  IconTerminal,
  IconUser,
  IconSparkles,
  IconTerminal2,
  IconUsersGroup,
  type TablerIcon,
} from "@tabler/icons-react";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import type { ComponentType, ReactElement, ReactNode } from "react";
import {
  type ActivityLine,
  cardRangeOf,
  cardTimeOf,
  type ActorIcon,
  actorOf,
  type DateZone,
  type Entry,
  type ShownActor,
} from "@/activity.ts";
import { relativeTime } from "@/components/entry-time.tsx";
import { OpenCodeLogo } from "@/components/opencode-logo.tsx";
import { TimelineTime } from "@/components/ui/timeline";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const kinds = {
  whatsapp: { Icon: IconBrandWhatsapp, label: "WhatsApp" },
  meeting: { Icon: IconUsersGroup, label: "Meeting" },
  session: { Icon: IconTerminal2, label: "Session" },
  agent: { Icon: IconSparkles, label: "Agent" },
  relayed: { Icon: IconArrowForwardUp, label: "Relayed" },
} satisfies Record<SourceKind["_tag"], { readonly Icon: TablerIcon; readonly label: string }>;

const icon = "size-3 shrink-0";

const actorMarks = {
  opencode: { Mark: OpenCodeLogo, className: "mx-1 h-5 w-4 shrink-0" },
  claude: { Mark: IconBrandClaude, className: icon },
  copilot: { Mark: IconBrandGithubCopilot, className: icon },
  cli: { Mark: IconTerminal, className: icon },
  you: { Mark: IconUser, className: icon },
  agent: { Mark: IconRobot, className: icon },
} satisfies Record<
  ActorIcon,
  {
    readonly Mark: ComponentType<{ className: string; "aria-hidden": true }>;
    readonly className: string;
  }
>;

const browserZone: DateZone = { locale: undefined, timeZone: undefined };

function ActorMark({ actor }: { actor: ShownActor }) {
  const { Mark, className } = actorMarks[actor.icon];
  return <Mark aria-hidden className={className} />;
}

function DateLine({
  Icon,
  label,
  children,
}: {
  Icon: TablerIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <p className="flex items-center gap-1">
      <Icon aria-hidden className="size-3 shrink-0" />
      <span className="sr-only">{label} </span>
      {children}
    </p>
  );
}

function SourceLine({
  source,
  range,
}: {
  source: Entry["source"];
  range: Option.Option<string>;
}): ReactElement | null {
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
          {Option.match(range, {
            onNone: () => null,
            onSome: (range) => (
              <DateLine Icon={IconMessages} label="Messages">
                {range}
              </DateLine>
            ),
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
  actor,
  editedAt,
  now,
}: {
  line: ActivityLine;
  actor: ShownActor;
  editedAt: Option.Option<DateTime.Utc>;
  now: number;
}) {
  const { at, source } = line.entry;
  const range = source?._tag === "Cited" ? cardRangeOf(source, now, browserZone) : Option.none();
  return (
    <TooltipContent className="max-w-sm flex-col items-start gap-1 px-3 py-2 [--opencode-ink:#EEEEEE] [--opencode-shade:0.28] dark:[--opencode-ink:#1F1F1F] dark:[--opencode-shade:0.2]">
      <p className="flex items-center gap-1">
        <ActorMark actor={actor} />
        {actor.name}
      </p>
      <SourceLine source={source} range={range} />
      <DateLine Icon={IconClock} label="Recorded">
        <TimeAt at={at} text={cardTimeOf(at, now, browserZone)} />
      </DateLine>
      {Option.match(editedAt, {
        onNone: () => null,
        onSome: (edited) => (
          <DateLine Icon={IconPencil} label="Edited">
            <TimeAt at={edited} text={cardTimeOf(edited, now, browserZone)} />
          </DateLine>
        ),
      })}
    </TooltipContent>
  );
}

export function EntryTimes({ line, now }: { line: ActivityLine; now: number }) {
  const { at } = line.entry;
  const editedAt = Option.fromNullishOr(line.note?.editedAt);
  const actor = actorOf(line.entry.actor);
  return (
    <span
      data-slot="entry-times"
      className="flex shrink-0 items-baseline gap-x-1.5 text-xs text-muted-foreground"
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
        <DetailsCard line={line} actor={actor} editedAt={editedAt} now={now} />
      </Tooltip>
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
    </span>
  );
}
