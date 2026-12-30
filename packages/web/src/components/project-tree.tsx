import type { Outline } from "@noteit/domain/project/project-outline.query";
import { IconChevronRight } from "@tabler/icons-react";
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
  type TreeItemData,
} from "@ui-sdk/react/tree";
import { cn } from "cn";
import * as Arr from "effect/Array";
import { useMemo } from "react";
import { StatusIcon } from "@/components/task-state.tsx";
import { TaskMarker, TaskTitle } from "@/components/task-title.tsx";
import { isShown, type Show } from "@/project-view.ts";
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
      readonly hasTasks: boolean;
      readonly children: ReadonlyArray<Node>;
    }
  | {
      readonly kind: "task";
      readonly value: string;
      readonly task: OutlineTask;
      readonly marker: BlockedOrWaiting | undefined;
      readonly matches: boolean;
      readonly children: ReadonlyArray<Node>;
    };

const sectionValue = (id: string) => `section:${id}`;
const taskValue = (id: string) => `task:${id}`;
const TaskPrefix = "task:";

const buildNodes = (outline: typeof Outline.Type, show: Show): ReadonlyArray<Node> => {
  const tree = outlineTree(outline.tasks);
  const markerOf = blockedOrWaiting(outline.tasks);
  const matches = isShown(show);
  const taskNodes = (tasks: ReadonlyArray<OutlineTask>): ReadonlyArray<Node> =>
    tasks
      .map((task): Node => ({
        kind: "task",
        value: taskValue(task.id),
        task,
        marker: markerOf(task),
        matches: matches(task),
        children: taskNodes(tree.subtasksOf(task.id)),
      }))
      .filter((node) => node.kind !== "task" || node.matches || node.children.length > 0);
  return [
    ...taskNodes(tree.topLevelIn(null)),
    ...outline.sections.map((section): Node => {
      const tasks = tree.topLevelIn(section.id);
      return {
        kind: "section",
        value: sectionValue(section.id),
        name: section.name,
        hasTasks: tasks.length > 0,
        children: taskNodes(tasks),
      };
    }),
  ];
};

const parentsShownForSubtasks = (nodes: ReadonlyArray<Node>): ReadonlyArray<string> =>
  Arr.flatMap(nodes, (node) => [
    ...(node.kind === "task" && !node.matches ? [node.value] : []),
    ...parentsShownForSubtasks(node.children),
  ]);

export const withMatchesVisible = (
  expanded: ReadonlyArray<string>,
  outline: typeof Outline.Type,
  show: Show,
): string[] => Arr.union(expanded, parentsShownForSubtasks(buildNodes(outline, show)));

const toData = (nodes: ReadonlyArray<Node>): TreeItemData[] =>
  nodes.map((node) => ({
    value: node.value,
    label: node.kind === "section" ? node.name : node.task.title,
    ...(node.children.length > 0 ? { children: toData(node.children) } : {}),
  }));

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
            <span className="min-w-0 font-medium wrap-anywhere">{node.name}</span>
            {node.children.length === 0 && (
              <span className="shrink-0 text-muted-foreground">
                {node.hasTasks ? "No tasks shown" : "No tasks"}
              </span>
            )}
          </>
        ) : (
          <>
            <StatusIcon status={node.task.status} />
            <TaskTitle status={node.task.status} muted={!node.matches}>
              {node.task.title}
            </TaskTitle>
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
  show,
  expanded,
  onExpandedChange,
  onOpenTask,
}: {
  outline: typeof Outline.Type;
  show: Show;
  expanded: string[] | undefined;
  onExpandedChange: (expanded: string[]) => void;
  onOpenTask: (task: (typeof Outline.Type)["tasks"][number]) => void;
}) {
  const nodes = useMemo(() => buildNodes(outline, show), [outline, show]);
  const expandedAtFirst = useMemo(
    () => [
      ...outline.sections.map((section) => sectionValue(section.id)),
      ...parentsShownForSubtasks(nodes),
    ],
    [outline, nodes],
  );
  return (
    <Tree
      aria-label={`${outline.project.name} sections and tasks`}
      items={toData(nodes)}
      mode="none"
      expandOnPress={false}
      expanded={expanded ?? expandedAtFirst}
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
