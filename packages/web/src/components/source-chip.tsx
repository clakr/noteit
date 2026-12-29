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
import type { ReactElement } from "react";
import { citedRangeFormat, citedRangeOf, type Entry } from "@/activity.ts";

const kinds = {
  whatsapp: { Icon: IconBrandWhatsapp, label: "WhatsApp" },
  meeting: { Icon: IconUsersGroup, label: "Meeting" },
  session: { Icon: IconTerminal2, label: "Session" },
  agent: { Icon: IconSparkles, label: "Agent" },
  relayed: { Icon: IconArrowForwardUp, label: "Relayed" },
} satisfies Record<SourceKind["_tag"], { readonly Icon: TablerIcon; readonly label: string }>;

const citedRanges = new Intl.DateTimeFormat(undefined, citedRangeFormat);

export function SourceChip({ source }: { source: Entry["source"] }): ReactElement | null {
  switch (source?._tag) {
    case undefined:
    case "Missing":
      return null;
    case "Relayed":
      return <span>{source.text}</span>;
    case "Cited": {
      const { Icon, label } = kinds[source.kind._tag];
      return (
        <span
          data-slot="source-chip"
          className="inline-flex items-center gap-1 rounded-sm bg-muted px-1.5 py-px"
        >
          <Icon aria-hidden className="size-3 shrink-0" />
          <span className="sr-only">{label}: </span>
          {source.name}
          {Option.match(citedRangeOf(source, citedRanges), {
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
  }
}
