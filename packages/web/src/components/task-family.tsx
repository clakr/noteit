import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import type { TaskId } from "@noteit/domain/task/task.id";
import { IconChevronRight } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemIndicator,
  TreeItemLabel,
  type TreeItemData,
} from "@ui-sdk/react/tree";
import { cn } from "cn";
import { StatusIcon } from "@/components/task-state.tsx";
import { taskLink } from "@/links.ts";

type FamilyTask = Pick<TaskContextResult["task"], "taskId" | "title" | "status">;

interface Node {
  readonly task: FamilyTask;
  readonly children: ReadonlyArray<Node>;
}

const subtasksOf = (subtree: TaskContextResult["subtree"], parentId: TaskId): ReadonlyArray<Node> =>
  subtree
    .filter((task) => task.parentId === parentId)
    .map((task) => ({ task, children: subtasksOf(subtree, task.taskId) }));

const familyOf = ({
  task,
  ancestors,
  subtree,
  siblings,
}: TaskContextResult): ReadonlyArray<Node> => {
  const current: Node = { task, children: subtasksOf(subtree, task.taskId) };
  const parent = ancestors.at(-1);
  if (parent === undefined) return current.children.length === 0 ? [] : [current];
  return [
    {
      task: parent,
      children: [current, ...siblings.map((sibling) => ({ task: sibling, children: [] }))],
    },
  ];
};

const toData = (nodes: ReadonlyArray<Node>): TreeItemData[] =>
  nodes.map((node) => ({
    value: node.task.taskId,
    label: node.task.title,
    ...(node.children.length > 0 ? { children: toData(node.children) } : {}),
  }));

const branchesOf = (nodes: ReadonlyArray<Node>): string[] =>
  nodes.flatMap((node) =>
    node.children.length > 0 ? [node.task.taskId, ...branchesOf(node.children)] : [],
  );

const rowClassName =
  "flex items-center gap-2 rounded-md px-2 py-1 text-sm outline-none [[data-slot=tree-item]:focus-visible>&]:ring-2 [[data-slot=tree-item]:focus-visible>&]:ring-ring/50";

function Items({ nodes, currentId }: { nodes: ReadonlyArray<Node>; currentId: TaskId }) {
  return nodes.map((node) => {
    const isCurrent = node.task.taskId === currentId;
    return (
      <TreeItem
        key={node.task.taskId}
        value={node.task.taskId}
        label={node.task.title}
        className="outline-none"
      >
        <TreeItemLabel
          {...(isCurrent ? {} : { render: <Link {...taskLink(node.task)} /> })}
          className={cn(rowClassName, isCurrent ? "bg-muted font-medium" : "hover:bg-muted")}
        >
          {node.children.length > 0 ? (
            <TreeItemIndicator className="cursor-pointer transition-transform data-expanded:rotate-90">
              <IconChevronRight aria-hidden className="size-4" />
            </TreeItemIndicator>
          ) : (
            <span aria-hidden className="size-4 shrink-0" />
          )}
          <StatusIcon status={node.task.status} />
          <span>{node.task.title}</span>
        </TreeItemLabel>
        {node.children.length > 0 && (
          <TreeGroup className="ps-4">
            <Items nodes={node.children} currentId={currentId} />
          </TreeGroup>
        )}
      </TreeItem>
    );
  });
}

export function TaskFamily({ context }: { context: TaskContextResult }) {
  const nodes = familyOf(context);
  if (nodes.length === 0) return null;
  const currentId = context.task.taskId;
  return (
    <section aria-labelledby="family" className="flex flex-col gap-2">
      <h2 id="family" className="font-medium">
        Family
      </h2>
      <Tree
        key={currentId}
        aria-labelledby="family"
        items={toData(nodes)}
        mode="none"
        expandOnPress={false}
        defaultExpanded={branchesOf(nodes)}
        current={currentId}
      >
        <Items nodes={nodes} currentId={currentId} />
      </Tree>
    </section>
  );
}
