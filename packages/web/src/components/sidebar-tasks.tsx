import type { Outline } from "@noteit/domain/project/project-outline.query";
import { ProjectId } from "@noteit/domain/project/project.id";
import { TaskId } from "@noteit/domain/task/task.id";
import { IconChevronRight, IconListDetails } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useId } from "react";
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
import { type OutlineTask, subtasksOf, topLevelTasks } from "@/task-order.ts";

interface Tree {
  readonly everyTask: ReadonlyArray<OutlineTask>;
  readonly openTaskId: TaskId | undefined;
  readonly openBranch: ReadonlySet<TaskId>;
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
  const subtasks = subtasksOf(tree.everyTask, task.id);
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
      <Collapsible defaultOpen={tree.openBranch.has(task.id)}>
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
  const topLevel = topLevelTasks(outline.tasks);
  const tree: Tree = {
    everyTask: outline.tasks,
    openTaskId,
    openBranch: ancestorsOf(outline.tasks, openTaskId),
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

function ProjectTasks({
  reads,
  projectId,
  openTaskId,
}: {
  reads: NoteitReads;
  projectId: ProjectId;
  openTaskId: TaskId | undefined;
}) {
  const label = useId();
  const outline = useQuery(projectOutline(reads, projectId));
  if (outline.isError) return null;
  return (
    <SidebarGroup>
      <SidebarGroupLabel id={label}>Tasks</SidebarGroupLabel>
      <SidebarMenu aria-labelledby={label}>
        {outline.isPending ? (
          <SidebarMenuItem>
            <SidebarMenuSkeleton aria-label="Loading tasks" showIcon />
          </SidebarMenuItem>
        ) : (
          <TopTasks key={openTaskId} outline={outline.data} openTaskId={openTaskId} />
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}

function TaskPageTasks({ reads, taskId }: { reads: NoteitReads; taskId: TaskId }) {
  const context = useQuery(taskContext(reads, taskId));
  if (!context.isSuccess) return null;
  return (
    <ProjectTasks reads={reads} projectId={context.data.project.projectId} openTaskId={taskId} />
  );
}

export function SidebarTasks({ reads }: { reads: NoteitReads }) {
  const { projectId, taskId } = useParams({ strict: false });
  if (taskId !== undefined) return <TaskPageTasks reads={reads} taskId={TaskId.make(taskId)} />;
  if (projectId !== undefined)
    return (
      <ProjectTasks reads={reads} projectId={ProjectId.make(projectId)} openTaskId={undefined} />
    );
  return null;
}
