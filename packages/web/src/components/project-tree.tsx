import type { Outline } from "@noteit/domain/project/project-outline.query";
import { IconChevronRight, type TablerIcon } from "@tabler/icons-react";
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
  type TreeItemData,
} from "@ui-sdk/react/tree";
import { cn } from "cn";
import { useMemo } from "react";
import { StatusIcon } from "@/components/task-state.tsx";
import { connectionIcons } from "@/components/connection-label.tsx";
import {
  type BlockedOrWaiting,
  blockedOrWaiting,
  type OutlineTask,
  outlineTree,
} from "@/task-order.ts";

type Node =
  | {
      readonly kind: "section";
      readonly value: string;
      readonly name: string;
      readonly children: ReadonlyArray<Node>;
    }
  | {
      readonly kind: "task";
      readonly value: string;
      readonly task: OutlineTask;
      readonly marker: BlockedOrWaiting | undefined;
      readonly children: ReadonlyArray<Node>;
    };

const sectionValue = (id: string) => `section:${id}`;
const taskValue = (id: string) => `task:${id}`;
const TaskPrefix = "task:";

const buildNodes = (outline: typeof Outline.Type, showCompleted: boolean): ReadonlyArray<Node> => {
  const tree = outlineTree(outline.tasks);
  const markerOf = blockedOrWaiting(outline.tasks);
  const taskNodes = (tasks: ReadonlyArray<OutlineTask>): ReadonlyArray<Node> =>
    tasks
      .map((task): Node => ({
        kind: "task",
        value: taskValue(task.id),
        task,
        marker: markerOf(task),
        children: taskNodes(tree.subtasksOf(task.id)),
      }))
      .filter(
        (node) =>
          showCompleted ||
          node.kind !== "task" ||
          node.task.status !== "completed" ||
          node.children.length > 0,
      );
  return [
    ...taskNodes(tree.topLevelIn(null)),
    ...outline.sections.map((section): Node => ({
      kind: "section",
      value: sectionValue(section.id),
      name: section.name,
      children: taskNodes(tree.topLevelIn(section.id)),
    })),
  ];
};

const toData = (nodes: ReadonlyArray<Node>): TreeItemData[] =>
  nodes.map((node) => ({
    value: node.value,
    label: node.kind === "section" ? node.name : node.task.title,
    ...(node.children.length > 0 ? { children: toData(node.children) } : {}),
  }));

const markers = {
  blocked: { Icon: connectionIcons.blocking, label: "Blocked" },
  "waiting on": { Icon: connectionIcons.waitingOn, label: "Waiting on" },
} satisfies Record<BlockedOrWaiting, { Icon: TablerIcon; label: string }>;

function TaskMarker({ marker }: { marker: BlockedOrWaiting }) {
  const { Icon, label } = markers[marker];
  return <Icon role="img" aria-label={label} className="size-3.5 shrink-0 text-muted-foreground" />;
}

function Indicator({ show }: { show: boolean }) {
  return show ? (
    <TreeItemIndicator className="cursor-pointer transition-transform data-expanded:rotate-90">
      <IconChevronRight aria-hidden className="size-4" />
    </TreeItemIndicator>
  ) : (
    <span aria-hidden className="size-4 shrink-0" />
  );
}

const rowClassName =
  "flex items-center gap-2 rounded-md px-2 py-1 text-sm outline-none hover:bg-muted [[data-slot=tree-item]:focus-visible>&]:ring-2 [[data-slot=tree-item]:focus-visible>&]:ring-ring/50";

function Items({ nodes }: { nodes: ReadonlyArray<Node> }) {
  return nodes.map((node) => (
    <TreeItem
      key={node.value}
      value={node.value}
      label={node.kind === "section" ? node.name : node.task.title}
      className="outline-none"
    >
      <TreeItemLabel
        className={cn(rowClassName, node.kind === "section" ? "cursor-default" : "cursor-pointer")}
      >
        <Indicator show={node.children.length > 0} />
        {node.kind === "section" ? (
          <>
            <span className="font-medium">{node.name}</span>
            {node.children.length === 0 && <span className="text-muted-foreground">No tasks</span>}
          </>
        ) : (
          <>
            <StatusIcon status={node.task.status} />
            <span
              className={cn(
                node.task.status === "completed" && "text-muted-foreground line-through",
              )}
            >
              {node.task.title}
            </span>
            {node.marker !== undefined && <TaskMarker marker={node.marker} />}
          </>
        )}
      </TreeItemLabel>
      {node.children.length > 0 && (
        <TreeGroup className="ps-4">
          <Items nodes={node.children} />
        </TreeGroup>
      )}
    </TreeItem>
  ));
}

export function ProjectTree({
  outline,
  showCompleted,
  expanded,
  onExpandedChange,
  onOpenTask,
}: {
  outline: typeof Outline.Type;
  showCompleted: boolean;
  expanded: string[] | undefined;
  onExpandedChange: (expanded: string[]) => void;
  onOpenTask: (task: (typeof Outline.Type)["tasks"][number]) => void;
}) {
  const nodes = useMemo(() => buildNodes(outline, showCompleted), [outline, showCompleted]);
  return (
    <Tree
      aria-label={`${outline.project.name} sections and tasks`}
      items={toData(nodes)}
      mode="none"
      expandOnPress={false}
      expanded={expanded ?? outline.sections.map((section) => sectionValue(section.id))}
      onExpandedChange={onExpandedChange}
      onAction={(value) => {
        if (!value.startsWith(TaskPrefix)) return;
        const taskId = value.slice(TaskPrefix.length);
        const task = outline.tasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) onOpenTask(task);
      }}
    >
      <Items nodes={nodes} />
    </Tree>
  );
}
