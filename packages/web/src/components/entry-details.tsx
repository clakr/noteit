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
import type { ReactElement, ReactNode } from "react";
import {
  type ActivityLine,
  cardRangeOf,
  cardTimeOf,
  type ClientIcon,
  clientOf,
  type DateZone,
  type Entry,
  type ShownClient,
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

const clientIcons = {
  claude: IconBrandClaude,
  copilot: IconBrandGithubCopilot,
  cli: IconTerminal,
  you: IconUser,
  agent: IconRobot,
} satisfies Record<Exclude<ClientIcon, "opencode">, TablerIcon>;

const browserZone: DateZone = { locale: undefined, timeZone: undefined };

function ClientMark({
  client,
  labelled,
  inverse = false,
}: {
  client: ShownClient;
  labelled: boolean;
  inverse?: boolean;
}) {
  if (client.icon === "opencode")
    return <OpenCodeLogo label={labelled ? client.name : ""} inverse={inverse} />;
  const Icon = clientIcons[client.icon];
  return labelled ? (
    <Icon role="img" aria-label={client.name} className="size-3 shrink-0" />
  ) : (
    <Icon aria-hidden className="size-3 shrink-0" />
  );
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

function KindIcon({ source }: { source: Entry["source"] }) {
  if (source?._tag !== "Cited") return null;
  const { Icon } = kinds[source.kind._tag];
  return <Icon aria-hidden className="size-3 shrink-0" />;
}

function SourceLine({
  source,
  now,
}: {
  source: Entry["source"];
  now: number;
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
          {Option.match(cardRangeOf(source, now, browserZone), {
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
  client,
  editedAt,
  now,
}: {
  line: ActivityLine;
  client: ShownClient;
  editedAt: Option.Option<DateTime.Utc>;
  now: number;
}) {
  return (
    <TooltipContent className="max-w-sm flex-col items-start gap-1 px-3 py-2">
      <p className="flex items-center gap-1">
        <ClientMark client={client} labelled={false} inverse />
        {client.name}
      </p>
      <SourceLine source={line.entry.source} now={now} />
      <DateLine Icon={IconClock} label="Recorded">
        <TimeAt at={line.entry.at} text={cardTimeOf(line.entry.at, now, browserZone)} />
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

export function EntryDetails({ line, now }: { line: ActivityLine; now: number }) {
  const { at } = line.entry;
  const editedAt = Option.fromNullishOr(line.note?.editedAt);
  const client = clientOf(line.entry.actor);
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
        <DetailsCard line={line} client={client} editedAt={editedAt} now={now} />
      </Tooltip>
      <ClientMark client={client} labelled />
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
