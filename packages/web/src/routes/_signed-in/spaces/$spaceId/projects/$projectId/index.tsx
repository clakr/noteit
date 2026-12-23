import { ProjectId } from "@noteit/domain/project/project.id";
import { UserId } from "@noteit/domain/user/user.id";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ProjectTree } from "@/components/project-tree.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { projectOutline } from "@/queries.ts";

export const Route = createFileRoute("/_signed-in/spaces/$spaceId/projects/$projectId/")({
  validateSearch: (search: Record<string, unknown>): { completed?: "show" } =>
    search["completed"] === "show" ? { completed: "show" } : {},
  component: Project,
});

function Project() {
  const { reads } = Route.useRouteContext();
  const { spaceId, projectId } = Route.useParams();
  const { completed } = Route.useSearch();
  const navigate = Route.useNavigate();
  const outline = useQuery(projectOutline(reads, UserId.make(spaceId), ProjectId.make(projectId)));
  if (outline.isPending) return <Skeleton aria-label="Loading project" className="h-48" />;
  if (outline.isError)
    return <ReadError error={outline.error} onRetry={() => void outline.refetch()} />;
  const { project, sections, tasks } = outline.data;
  const showCompleted = completed === "show";
  const completedCount = tasks.filter((task) => task.status === "completed").length;
  return (
    <>
      <h1 className="font-heading text-lg font-medium">{project.name}</h1>
      {sections.length === 0 && tasks.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No sections or tasks yet</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <Button
            variant="outline"
            className="self-start"
            aria-pressed={showCompleted}
            onClick={() =>
              void navigate({
                search: showCompleted ? {} : { completed: "show" },
              })
            }
          >
            {showCompleted ? <IconEyeOff aria-hidden /> : <IconEye aria-hidden />}
            Show completed ({completedCount})
          </Button>
          <ProjectTree
            outline={outline.data}
            showCompleted={showCompleted}
            onOpenTask={(taskId) =>
              void navigate({
                to: "/spaces/$spaceId/projects/$projectId/tasks/$taskId",
                params: { spaceId, projectId, taskId },
              })
            }
          />
        </>
      )}
    </>
  );
}
