import { ProjectId } from "@noteit/domain/project/project.id";
import { UserId } from "@noteit/domain/user/user.id";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ProjectTree } from "@/components/project-tree.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { projectOutline } from "@/queries.ts";

export const Route = createFileRoute("/_signed-in/spaces/$spaceId/projects/$projectId/")({
  component: Project,
});

function Project() {
  const { reads } = Route.useRouteContext();
  const { spaceId, projectId } = Route.useParams();
  const navigate = Route.useNavigate();
  const outline = useQuery(projectOutline(reads, UserId.make(spaceId), ProjectId.make(projectId)));
  if (outline.isPending) return <Skeleton aria-label="Loading project" className="h-48" />;
  if (outline.isError)
    return <ReadError error={outline.error} onRetry={() => void outline.refetch()} />;
  const { project, sections, tasks } = outline.data;
  return (
    <>
      <nav className="text-sm text-muted-foreground">
        <Link to="/">Projects</Link>
      </nav>
      <h1 className="font-heading text-lg font-medium">{project.name}</h1>
      {sections.length === 0 && tasks.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No sections or tasks yet</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ProjectTree
          outline={outline.data}
          onOpenTask={(taskId) =>
            void navigate({
              to: "/spaces/$spaceId/projects/$projectId/tasks/$taskId",
              params: { spaceId, projectId, taskId },
            })
          }
        />
      )}
    </>
  );
}
