import type { TaskStatus } from "@noteit/domain/task/task-status";
import type { TablerIcon } from "@tabler/icons-react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { connectionIcons } from "@/components/connection-label.tsx";
import type { BlockedOrWaiting } from "@/task-order.ts";

const markers = {
  blocked: { Icon: connectionIcons.blocking, label: "Blocked" },
  "waiting on": { Icon: connectionIcons.waitingOn, label: "Waiting on" },
} satisfies Record<BlockedOrWaiting, { Icon: TablerIcon; label: string }>;

export function TaskMarker({ marker }: { marker: BlockedOrWaiting }) {
  const { Icon, label } = markers[marker];
  return <Icon role="img" aria-label={label} className="size-3.5 shrink-0 text-muted-foreground" />;
}

export function TaskTitle({
  status,
  muted = false,
  children,
}: {
  status: TaskStatus;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "min-w-0 wrap-anywhere",
        (muted || status === "completed") && "text-muted-foreground",
        status === "completed" && "line-through",
      )}
    >
      {children}
    </span>
  );
}
