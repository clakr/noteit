import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ReadError } from "@/components/read-error.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { listProjects } from "@/queries.ts";
import { slug } from "@/slug.ts";

export const Route = createFileRoute("/_signed-in/")({
  component: Projects,
});

function Projects() {
  const { reads } = Route.useRouteContext();
  const projects = useQuery(listProjects(reads));
  return (
    <>
      <h1 className="font-heading text-lg font-medium">Projects</h1>
      {projects.isPending ? (
        <Skeleton aria-label="Loading projects" className="h-24" />
      ) : projects.isError ? (
        <ReadError error={projects.error} onRetry={() => void projects.refetch()} />
      ) : projects.data.projects.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No projects yet</EmptyTitle>
            <EmptyDescription>Projects your agents create show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-1">
          {projects.data.projects.map((project) => (
            <li key={project.projectId}>
              <Link
                to="/projects/$projectId/{-$slug}"
                params={{ projectId: project.projectId, slug: slug(project.name) }}
                className="block rounded-md px-2 py-1 text-sm hover:bg-muted"
              >
                {project.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
