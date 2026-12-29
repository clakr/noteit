import type { SourceKind } from "@noteit/domain/source/source-kind";
import {
  IconArrowForwardUp,
  IconBrandWhatsapp,
  IconSparkles,
  IconTerminal2,
  IconUsersGroup,
  type TablerIcon,
} from "@tabler/icons-react";
import * as Option from "effect/Option";
import {
  type ActivityLine,
  citedRangeFormat,
  type SourceChipData,
  sourceChipOf,
} from "@/activity.ts";

const kinds = {
  whatsapp: { Icon: IconBrandWhatsapp, label: "WhatsApp" },
  meeting: { Icon: IconUsersGroup, label: "Meeting" },
  session: { Icon: IconTerminal2, label: "Session" },
  agent: { Icon: IconSparkles, label: "Agent" },
  relayed: { Icon: IconArrowForwardUp, label: "Relayed" },
} satisfies Record<SourceKind["_tag"], { readonly Icon: TablerIcon; readonly label: string }>;

const citedRanges = new Intl.DateTimeFormat(undefined, citedRangeFormat);

function Chip({ chip }: { chip: SourceChipData }) {
  if (chip._tag === "Relayed") return <span>{chip.text}</span>;
  const { Icon, label } = kinds[chip.kind];
  return (
    <span
      data-slot="source-chip"
      className="inline-flex items-center gap-1 rounded-sm bg-muted px-1.5 py-px"
    >
      <Icon aria-hidden className="size-3 shrink-0" />
      <span className="sr-only">{label}: </span>
      {chip.name}
      {Option.match(chip.range, {
        onNone: () => null,
        onSome: (range) => (
          <>
            <span aria-hidden>·</span>
            <span>{range}</span>
          </>
        ),
      })}
    </span>
  );
}

export function SourceChip({ source }: { source: ActivityLine["entry"]["source"] }) {
  return Option.match(sourceChipOf(source, citedRanges), {
    onNone: () => null,
    onSome: (chip) => <Chip chip={chip} />,
  });
}
