import { ProjectId } from "@noteit/domain/project/project.id";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import * as Arr from "effect/Array";
import { ProjectTree } from "@/components/project-tree.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useReplaceStaleAddress } from "@/hooks/use-replace-stale-address.ts";
import { projectLink, taskLink } from "@/links.ts";
import { projectOutline } from "@/queries.ts";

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
  const { projectId } = Route.useParams();
  const { completed } = Route.useSearch();
  const navigate = Route.useNavigate();
  const treeExpanded = useLocation({ select: (location) => location.state.projectTreeExpanded });
  const outline = useQuery(projectOutline(reads, ProjectId.make(projectId)));
  useReplaceStaleAddress(
    outline.isSuccess
      ? projectLink({ projectId: outline.data.project.id, name: outline.data.project.name })
      : undefined,
  );
  if (outline.isPending) return <Skeleton aria-label="Loading project" className="h-48" />;
  if (outline.isError)
    return <ReadError error={outline.error} onRetry={() => void outline.refetch()} />;
  const { project, sections, tasks } = outline.data;
  const showCompleted = completed === "show";
  const empty = sections.length === 0 && tasks.length === 0;
  const allHidden =
    !showCompleted &&
    !empty &&
    sections.length === 0 &&
    Arr.every(tasks, (task) => task.status === "completed");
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
      ) : allHidden ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>All tasks completed</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              onClick={() => void navigate({ search: { completed: "show" }, state: true })}
            >
              Show completed tasks
            </Button>
          </EmptyContent>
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
          onOpenTask={(task) => void navigate(taskLink({ taskId: task.id, title: task.title }))}
        />
      )}
    </>
  );
}
