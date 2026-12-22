import { ProjectId } from "@noteit/domain/project/project.id";
import type { TaskSummary } from "@noteit/domain/task/task-context.query";
import { TaskId } from "@noteit/domain/task/task.id";
import { UserId } from "@noteit/domain/user/user.id";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { cn } from "cn";
import { Fragment, type ReactNode } from "react";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NoteitReads } from "@/noteit-reads.ts";
import { projectOutline, taskContext } from "@/queries.ts";

const MAX_ANCESTORS = 3;

interface Crumb {
  readonly key: string;
  readonly content: ReactNode;
}

export function HeaderBreadcrumb({ reads }: { reads: NoteitReads }) {
  const { spaceId, projectId, taskId } = useParams({ strict: false });
  if (spaceId === undefined || projectId === undefined) return <Trail crumbs={[projectsPage]} />;
  const space = UserId.make(spaceId);
  const project = ProjectId.make(projectId);
  return taskId === undefined ? (
    <ProjectTrail reads={reads} spaceId={space} projectId={project} />
  ) : (
    <TaskTrail reads={reads} spaceId={space} projectId={project} taskId={TaskId.make(taskId)} />
  );
}

const projectsPage: Crumb = { key: "projects", content: <BreadcrumbPage>Projects</BreadcrumbPage> };

const projectsLink: Crumb = {
  key: "projects",
  content: <BreadcrumbLink render={<Link to="/" />}>Projects</BreadcrumbLink>,
};

function ProjectTrail({
  reads,
  spaceId,
  projectId,
}: {
  reads: NoteitReads;
  spaceId: UserId;
  projectId: ProjectId;
}) {
  const outline = useQuery(projectOutline(reads, spaceId, projectId));
  if (!outline.isSuccess) return <Trail crumbs={[projectsLink]} />;
  return (
    <Trail
      crumbs={[
        projectsLink,
        { key: projectId, content: <BreadcrumbPage>{outline.data.project.name}</BreadcrumbPage> },
      ]}
    />
  );
}

function TaskTrail({
  reads,
  spaceId,
  projectId,
  taskId,
}: {
  reads: NoteitReads;
  spaceId: UserId;
  projectId: ProjectId;
  taskId: TaskId;
}) {
  const context = useQuery(taskContext(reads, spaceId, projectId, taskId));
  if (!context.isSuccess) return <Trail crumbs={[projectsLink]} />;
  const { project, ancestors, task } = context.data;
  const taskLink = (ancestor: typeof TaskSummary.Type) => (
    <Link
      to="/spaces/$spaceId/projects/$projectId/tasks/$taskId"
      params={{ spaceId, projectId, taskId: ancestor.taskId }}
    />
  );
  const ancestorCrumb = (ancestor: typeof TaskSummary.Type): Crumb => ({
    key: ancestor.taskId,
    content: <BreadcrumbLink render={taskLink(ancestor)}>{ancestor.title}</BreadcrumbLink>,
  });
  const [first, ...rest] = ancestors;
  const middle = rest.slice(0, -1);
  const last = rest.at(-1);
  const ancestorCrumbs: ReadonlyArray<Crumb> =
    ancestors.length > MAX_ANCESTORS && first !== undefined && last !== undefined
      ? [
          ancestorCrumb(first),
          {
            key: "more",
            content: (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="More tasks"
                  className="flex items-center gap-1 hover:text-foreground"
                >
                  <BreadcrumbEllipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-auto">
                  {middle.map((ancestor) => (
                    <DropdownMenuItem key={ancestor.taskId} render={taskLink(ancestor)}>
                      {ancestor.title}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ),
          },
          ancestorCrumb(last),
        ]
      : ancestors.map(ancestorCrumb);
  return (
    <Trail
      crumbs={[
        projectsLink,
        {
          key: projectId,
          content: (
            <BreadcrumbLink
              render={
                <Link
                  to="/spaces/$spaceId/projects/$projectId"
                  params={{ spaceId, projectId }}
                  activeOptions={{ exact: true }}
                />
              }
            >
              {project.name}
            </BreadcrumbLink>
          ),
        },
        ...ancestorCrumbs,
        { key: taskId, content: <BreadcrumbPage>{task.title}</BreadcrumbPage> },
      ]}
    />
  );
}

function Trail({ crumbs }: { crumbs: ReadonlyArray<Crumb> }) {
  const shownWhenNarrow = (index: number) => index >= crumbs.length - 2;
  return (
    <Breadcrumb className="min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb.key}>
            {index > 0 && (
              <BreadcrumbSeparator
                className={cn("shrink-0", !shownWhenNarrow(index - 1) && "hidden @xl/header:block")}
              />
            )}
            <BreadcrumbItem
              className={cn(
                "min-w-0 *:truncate",
                index < crumbs.length - 1 && "max-w-48",
                !shownWhenNarrow(index) && "hidden @xl/header:inline-flex",
              )}
            >
              {crumb.content}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
