import type { TaskStatus } from "@noteit/domain/task/task-status";
import { IconCircle, IconCircleCheck, IconCircleHalf2 } from "@tabler/icons-react";

export const statusIcons = {
  open: { Icon: IconCircle, label: "Open" },
  "in progress": { Icon: IconCircleHalf2, label: "In progress" },
  completed: { Icon: IconCircleCheck, label: "Completed" },
} satisfies Record<TaskStatus, unknown>;

export function StatusIcon({ status }: { status: TaskStatus }) {
  const { Icon, label } = statusIcons[status];
  return <Icon role="img" aria-label={label} className="size-4 shrink-0" />;
}
