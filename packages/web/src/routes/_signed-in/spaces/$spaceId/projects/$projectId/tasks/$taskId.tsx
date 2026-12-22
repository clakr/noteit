import { ProjectId } from "@noteit/domain/project/project.id";
import { TaskId } from "@noteit/domain/task/task.id";
import { UserId } from "@noteit/domain/user/user.id";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ReadError } from "@/components/read-error.tsx";
import { DoneMark, StatusBadge } from "@/components/task-state.tsx";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { taskContext } from "@/queries.ts";

export const Route = createFileRoute(
  "/_signed-in/spaces/$spaceId/projects/$projectId/tasks/$taskId",
)({
  component: Task,
});

function Task() {
  const { reads } = Route.useRouteContext();
  const { spaceId, projectId, taskId } = Route.useParams();
  const context = useQuery(
    taskContext(reads, UserId.make(spaceId), ProjectId.make(projectId), TaskId.make(taskId)),
  );
  if (context.isPending) return <Skeleton aria-label="Loading task" className="h-48" />;
  if (context.isError)
    return <ReadError error={context.error} onRetry={() => void context.refetch()} />;
  const { project, task, notes } = context.data;
  return (
    <>
      <nav className="flex gap-2 text-sm text-muted-foreground">
        <Link to="/">Projects</Link>
        <span aria-hidden>/</span>
        <Link to="/spaces/$spaceId/projects/$projectId" params={{ spaceId, projectId }}>
          {project.name}
        </Link>
      </nav>
      <header className="flex items-center gap-2">
        <DoneMark status={task.status} />
        <h1 className="font-heading text-lg font-medium">{task.title}</h1>
        <StatusBadge status={task.status} />
      </header>
      <section aria-labelledby="description" className="flex flex-col gap-2">
        <h2 id="description" className="font-medium">
          Description
        </h2>
        {task.description === "" ? (
          <p className="text-sm text-muted-foreground">No description.</p>
        ) : (
          <p className="text-sm whitespace-pre-wrap">{task.description}</p>
        )}
      </section>
      <section aria-labelledby="notes" className="flex flex-col gap-2">
        <h2 id="notes" className="font-medium">
          Notes
        </h2>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {notes.map((note) => (
              <li key={note.noteId}>
                <Card>
                  <CardContent className="flex flex-col gap-2">
                    {(note.fyi !== null || note.late || note.replacedBy !== null) && (
                      <div className="flex gap-1">
                        {note.fyi !== null && (
                          <Badge variant="secondary">FYI {note.fyi.status}</Badge>
                        )}
                        {note.late && <Badge variant="secondary">after completion</Badge>}
                        {note.replacedBy !== null && <Badge variant="secondary">out of date</Badge>}
                      </div>
                    )}
                    <p className="text-sm whitespace-pre-wrap">{note.body}</p>
                    {note.attachments.length > 0 && (
                      <ul className="text-xs text-muted-foreground">
                        {note.attachments
                          .filter((attachment) => !attachment.deleted)
                          .map((attachment) => (
                            <li key={attachment.attachmentId}>{attachment.fileName}</li>
                          ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
