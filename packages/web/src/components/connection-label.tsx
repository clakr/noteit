import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import {
  IconArrowForward,
  IconArrowsHorizontal,
  IconCornerLeftUp,
  IconHourglass,
  IconLink,
  IconLock,
  IconSitemap,
  type TablerIcon,
} from "@tabler/icons-react";

export type Connection =
  | "parent"
  | "siblings"
  | "subtasks"
  | "blocking"
  | "followUps"
  | "relatesTo"
  | "waitingOn";

export const connectionIcons = {
  parent: IconCornerLeftUp,
  siblings: IconArrowsHorizontal,
  subtasks: IconSitemap,
  blocking: IconLock,
  followUps: IconArrowForward,
  relatesTo: IconLink,
  waitingOn: IconHourglass,
} satisfies Record<Connection, TablerIcon>;

const connectionTitles = {
  parent: "Parent",
  siblings: "Siblings",
  subtasks: "Subtasks",
  blocking: "Blocking",
  followUps: "Follow-ups",
  relatesTo: "Relates to",
  waitingOn: "Waiting on",
} satisfies Record<Connection, string>;

export const relationLabels = {
  blockedBy: "Blocked by",
  blocks: "Blocks",
  followUpOf: "Follow-up of",
  followedUpBy: "Followed up by",
  relatesTo: "Relates to",
  waitingOn: "Waiting on",
} satisfies Record<keyof TaskContextResult["relations"], string>;

export function ConnectionLabel({ connection, id }: { connection: Connection; id: string }) {
  const Icon = connectionIcons[connection];
  return (
    <h3
      id={id}
      className="flex items-center gap-1.5 px-2 text-xs font-medium text-muted-foreground"
    >
      <Icon aria-hidden className="size-3 shrink-0" />
      {connectionTitles[connection]}
    </h3>
  );
}
