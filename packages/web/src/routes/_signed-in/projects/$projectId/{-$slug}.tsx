import { ProjectId } from "@noteit/domain/project/project.id";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { ProjectTree } from "@/components/project-tree.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { projectOutline } from "@/queries.ts";
import { slug } from "@/slug.ts";

declare module "@tanstack/react-router" {
  interface HistoryState {
    projectTreeExpanded?: string[];
  }
}

export const Route = createFileRoute("/_signed-in/projects/$projectId/{-$slug}")({
  validateSearch: (search: Record<string, unknown>): { completed?: "show" } =>
    search["completed"] === "show" ? { completed: "show" } : {},
  component: Project,
});

function Project() {
  const { reads } = Route.useRouteContext();
  const { projectId, slug: urlSlug } = Route.useParams();
  const { completed } = Route.useSearch();
  const navigate = Route.useNavigate();
  const treeExpanded = useLocation({ select: (location) => location.state.projectTreeExpanded });
  const outline = useQuery(projectOutline(reads, ProjectId.make(projectId)));
  const currentSlug = outline.isSuccess ? slug(outline.data.project.name) : urlSlug;
  useEffect(() => {
    if (currentSlug === urlSlug) return;
    void navigate({
      params: { projectId, slug: currentSlug },
      search: true,
      state: true,
      replace: true,
      resetScroll: false,
    });
  }, [currentSlug, urlSlug, projectId, navigate]);
  if (outline.isPending) return <Skeleton aria-label="Loading project" className="h-48" />;
  if (outline.isError)
    return <ReadError error={outline.error} onRetry={() => void outline.refetch()} />;
  const { project, sections, tasks } = outline.data;
  const slugOfTask = (taskId: string) => {
    const task = tasks.find((candidate) => candidate.id === taskId);
    return task === undefined ? undefined : slug(task.title);
  };
  const showCompleted = completed === "show";
  const empty = sections.length === 0 && tasks.length === 0;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-heading text-lg font-medium">{project.name}</h1>
        {!empty && (
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger
                render={
                  <DropdownMenuTrigger
                    render={<Button variant="ghost" size="icon" aria-label="View options" />}
                  />
                }
              >
                <IconAdjustmentsHorizontal aria-hidden />
              </TooltipTrigger>
              <TooltipContent>View options</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuCheckboxItem
                checked={showCompleted}
                onCheckedChange={(checked) =>
                  void navigate({ search: checked ? { completed: "show" } : {}, state: true })
                }
              >
                Show completed tasks
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {empty ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No sections or tasks yet</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ProjectTree
          outline={outline.data}
          showCompleted={showCompleted}
          expanded={treeExpanded}
          onExpandedChange={(expanded) =>
            void navigate({
              search: true,
              state: (state) => ({ ...state, projectTreeExpanded: expanded }),
              replace: true,
              resetScroll: false,
            })
          }
          onOpenTask={(taskId) =>
            void navigate({
              to: "/tasks/$taskId/{-$slug}",
              params: { taskId, slug: slugOfTask(taskId) },
            })
          }
        />
      )}
    </>
  );
}
