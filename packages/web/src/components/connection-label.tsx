import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import {
  IconArrowForward,
  IconHourglass,
  IconLink,
  IconLock,
  IconSitemap,
  type TablerIcon,
} from "@tabler/icons-react";

export type Connection = "family" | keyof TaskContextResult["relations"];

export const connectionIcons = {
  family: IconSitemap,
  blockedBy: IconLock,
  blocks: IconLock,
  followUpOf: IconArrowForward,
  followedUpBy: IconArrowForward,
  relatesTo: IconLink,
  waitingOn: IconHourglass,
} satisfies Record<Connection, TablerIcon>;

const connectionLabels = {
  family: "Family",
  blockedBy: "Blocked by",
  blocks: "Blocks",
  followUpOf: "Follow-up of",
  followedUpBy: "Followed up by",
  relatesTo: "Relates to",
  waitingOn: "Waiting on",
} satisfies Record<Connection, string>;

export function ConnectionLabel({ connection, id }: { connection: Connection; id: string }) {
  const Icon = connectionIcons[connection];
  return (
    <h3
      id={id}
      className="flex items-center gap-1.5 px-2 text-xs font-medium text-muted-foreground"
    >
      <Icon aria-hidden className="size-3 shrink-0" />
      {connectionLabels[connection]}
    </h3>
  );
}
