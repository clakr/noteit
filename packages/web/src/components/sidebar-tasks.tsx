import type { Outline } from "@noteit/domain/project/project-outline.query";
import { ProjectId } from "@noteit/domain/project/project.id";
import { TaskId } from "@noteit/domain/task/task.id";
import { IconChevronRight, IconListDetails } from "@tabler/icons-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { useId, useMemo, useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
} from "@/components/ui/sidebar";
import { StatusIcon } from "@/components/task-state.tsx";
import { projectLink, taskLink } from "@/links.ts";
import type { NoteitReads } from "@/noteit-reads.ts";
import { projectOutline, taskContext } from "@/queries.ts";
import { type OutlineTask, type OutlineTree, outlineTree } from "@/task-order.ts";

interface Tree {
  readonly sorted: OutlineTree;
  readonly openTaskId: TaskId | undefined;
  readonly expanded: ReadonlySet<TaskId>;
  readonly setExpanded: (taskId: TaskId, expanded: boolean) => void;
}

const ancestorsOf = (everyTask: ReadonlyArray<OutlineTask>, taskId: TaskId | undefined) => {
  const parentOf = new Map(everyTask.map((task) => [task.id, task.parentId]));
  const ancestors = new Set<TaskId>();
  let parentId = taskId === undefined ? null : (parentOf.get(taskId) ?? null);
  while (parentId !== null && !ancestors.has(parentId)) {
    ancestors.add(parentId);
    parentId = parentOf.get(parentId) ?? null;
  }
  return ancestors;
};

function TaskRow({ task, tree }: { task: OutlineTask; tree: Tree }) {
  const subtasks = tree.sorted.subtasksOf(task.id);
  const title = (
    <SidebarMenuButton
      isActive={task.id === tree.openTaskId}
      className="ps-8 group-has-data-[sidebar=menu-action]/menu-item:pe-2"
      render={<Link {...taskLink({ taskId: task.id, title: task.title })} />}
    >
      <StatusIcon status={task.status} />
      <span className={task.status === "completed" ? "text-muted-foreground" : undefined}>
        {task.title}
      </span>
    </SidebarMenuButton>
  );
  if (subtasks.length === 0) return <SidebarMenuItem>{title}</SidebarMenuItem>;
  return (
    <SidebarMenuItem>
      <Collapsible
        open={tree.expanded.has(task.id)}
        onOpenChange={(expanded) => tree.setExpanded(task.id, expanded)}
      >
        {title}
        <CollapsibleTrigger
          aria-label={`Subtasks of ${task.title}`}
          render={<SidebarMenuAction className="right-auto left-1 [&[data-open]>svg]:rotate-90" />}
        >
          <IconChevronRight className="transition-transform" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub className="me-0 pe-0">
            {subtasks.map((subtask) => (
              <TaskRow key={subtask.id} task={subtask} tree={tree} />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  );
}

const SHOWN_TASKS = 5;

function TopTasks({
  outline,
  openTaskId,
}: {
  outline: typeof Outline.Type;
  openTaskId: TaskId | undefined;
}) {
  const sorted = useMemo(() => outlineTree(outline.tasks), [outline.tasks]);
  const topLevel = sorted.openTopLevel;
  const [expanded, setExpandedSet] = useState(() => ancestorsOf(outline.tasks, openTaskId));
  const [expandedFor, setExpandedFor] = useState(openTaskId);
  if (expandedFor !== openTaskId) {
    setExpandedFor(openTaskId);
    setExpandedSet(new Set([...expanded, ...ancestorsOf(outline.tasks, openTaskId)]));
  }
  const tree: Tree = {
    sorted,
    openTaskId,
    expanded,
    setExpanded: (taskId, isExpanded) =>
      setExpandedSet((current) => {
        const next = new Set(current);
        if (isExpanded) next.add(taskId);
        else next.delete(taskId);
        return next;
      }),
  };
  return (
    <>
      {topLevel.slice(0, SHOWN_TASKS).map((task) => (
        <TaskRow key={task.id} task={task} tree={tree} />
      ))}
      {topLevel.length > SHOWN_TASKS && (
        <SidebarMenuItem>
          <SidebarMenuButton
            className="text-muted-foreground"
            render={
              <Link
                {...projectLink({ projectId: outline.project.id, name: outline.project.name })}
              />
            }
          >
            <IconListDetails />
            <span>View all ({topLevel.length})</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      )}
    </>
  );
}

const decodeTaskId = Schema.decodeUnknownOption(TaskId);

function ProjectTasks({
  reads,
  projectIdParam,
  taskIdParam,
}: {
  reads: NoteitReads;
  projectIdParam: ProjectId | undefined;
  taskIdParam: string | undefined;
}) {
  const label = useId();
  const openTask = useQuery({
    ...taskContext(reads, projectIdParam === undefined ? taskIdParam : undefined),
    placeholderData: keepPreviousData,
  });
  const projectId = projectIdParam ?? openTask.data?.project.projectId;
  const outline = useQuery(projectOutline(reads, projectId));
  if (openTask.isError || outline.isError) return null;
  return (
    <SidebarGroup>
      <SidebarGroupLabel id={label}>Tasks</SidebarGroupLabel>
      <SidebarMenu aria-labelledby={label}>
        {outline.data === undefined ? (
          <SidebarMenuItem>
            <SidebarMenuSkeleton aria-label="Loading tasks" showIcon />
          </SidebarMenuItem>
        ) : (
          <TopTasks
            outline={outline.data}
            openTaskId={Option.getOrUndefined(decodeTaskId(taskIdParam))}
          />
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export function SidebarTasks({ reads }: { reads: NoteitReads }) {
  const { projectId, taskId } = useParams({ strict: false });
  if (projectId === undefined && taskId === undefined) return null;
  return (
    <ProjectTasks
      reads={reads}
      projectIdParam={projectId === undefined ? undefined : ProjectId.make(projectId)}
      taskIdParam={taskId}
    />
  );
}
