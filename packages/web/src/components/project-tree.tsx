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
import { useId, useMemo } from "react";
import { idList, RowLabels, rowLabelIds } from "@/components/task-labels.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { TaskMarker, TaskTitle } from "@/components/task-title.tsx";
import { labelsOfTask, type OutlineLabel } from "@/outline-labels.ts";
import { isShown, type TaskFilter } from "@/project-view.ts";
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
      readonly labels: ReadonlyArray<OutlineLabel>;
      readonly matches: boolean;
      readonly children: ReadonlyArray<Node>;
    };

const sectionValue = (id: string) => `section:${id}`;
const taskValue = (id: string) => `task:${id}`;
const TaskPrefix = "task:";

const buildNodes = (outline: typeof Outline.Type, filter: TaskFilter): ReadonlyArray<Node> => {
  const tree = outlineTree(outline.tasks);
  const markerOf = blockedOrWaiting(outline.tasks);
  const labelsOf = labelsOfTask(outline.labels);
  const matches = isShown(outline.labels, filter);
  const taskNodes = (tasks: ReadonlyArray<OutlineTask>): ReadonlyArray<Node> =>
    tasks
      .map((task): Node => ({
        kind: "task",
        value: taskValue(task.id),
        task,
        marker: markerOf(task),
        labels: labelsOf(task),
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
  filter: TaskFilter,
): string[] => Arr.union(expanded, parentsShownForSubtasks(buildNodes(outline, filter)));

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
  "flex items-start gap-2 rounded-md px-2 py-1 text-sm outline-none hover:bg-muted [[data-slot=tree-item]:focus-visible>&]:ring-2 [[data-slot=tree-item]:focus-visible>&]:ring-ring/50";

type SectionNode = Extract<Node, { kind: "section" }>;
type TaskNode = Extract<Node, { kind: "task" }>;

const statusId = (rowId: string) => `${rowId}-status`;
const titleId = (rowId: string) => `${rowId}-title`;
const markerId = (rowId: string) => `${rowId}-marker`;

const namesOfTaskRow = (rowId: string, { marker, labels }: TaskNode) => ({
  "aria-labelledby": idList([
    statusId(rowId),
    titleId(rowId),
    ...(marker === undefined ? [] : [markerId(rowId)]),
  ]),
  "aria-describedby": idList(rowLabelIds(rowId, labels)),
});

function SectionRow({ node }: { node: SectionNode }) {
  return (
    <>
      <span className="min-w-0 font-medium wrap-anywhere">{node.name}</span>
      {node.children.length === 0 && (
        <span className="shrink-0 text-muted-foreground">
          {node.hasTasks ? "No tasks shown" : "No tasks"}
        </span>
      )}
    </>
  );
}

function TaskRow({ node, rowId }: { node: TaskNode; rowId: string }) {
  return (
    <>
      <span id={statusId(rowId)} className="flex h-5 shrink-0 items-center">
        <StatusIcon status={node.task.status} />
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3">
        <span className="flex min-w-0 items-start gap-2">
          <span id={titleId(rowId)} className="min-w-0">
            <TaskTitle status={node.task.status} muted={!node.matches}>
              {node.task.title}
            </TaskTitle>
          </span>
          {node.marker !== undefined && (
            <span id={markerId(rowId)} className="flex h-5 shrink-0 items-center">
              <TaskMarker marker={node.marker} />
            </span>
          )}
        </span>
        <RowLabels rowId={rowId} labels={node.labels} />
      </span>
    </>
  );
}

function Items({ nodes }: { nodes: ReadonlyArray<Node> }) {
  const id = useId();
  return nodes.map((node) => {
    const rowId = `${id}-${node.value}`;
    return (
      <TreeItem
        key={node.value}
        value={node.value}
        label={node.kind === "section" ? node.name : node.task.title}
        className="outline-none"
        {...(node.kind === "section" ? {} : namesOfTaskRow(rowId, node))}
      >
        <TreeItemLabel
          className={cn(
            rowClassName,
            node.kind === "section" ? "cursor-default" : "cursor-pointer",
          )}
        >
          <span className="flex h-5 shrink-0 items-center">
            <Indicator show={node.children.length > 0} />
          </span>
          {node.kind === "section" ? (
            <SectionRow node={node} />
          ) : (
            <TaskRow node={node} rowId={rowId} />
          )}
        </TreeItemLabel>
        {node.children.length > 0 && (
          <TreeGroup className="ps-4">
            <Items nodes={node.children} />
          </TreeGroup>
        )}
      </TreeItem>
    );
  });
}

export function ProjectTree({
  outline,
  show,
  label,
  expanded,
  onExpandedChange,
  onOpenTask,
}: {
  outline: typeof Outline.Type;
  expanded: string[] | undefined;
  onExpandedChange: (expanded: string[]) => void;
  onOpenTask: (task: (typeof Outline.Type)["tasks"][number]) => void;
} & TaskFilter) {
  const nodes = useMemo(() => buildNodes(outline, { show, label }), [outline, show, label]);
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
