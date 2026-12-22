import type { TaskStatus } from "@noteit/domain/task/task-status";
import { IconCircle, IconCircleCheck } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";

export function DoneMark({ status }: { status: TaskStatus }) {
  return status === "completed" ? (
    <IconCircleCheck role="img" aria-label="Done" className="size-4 shrink-0" />
  ) : (
    <IconCircle role="img" aria-label="Open" className="size-4 shrink-0" />
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <Badge variant="outline">{status}</Badge>;
}
