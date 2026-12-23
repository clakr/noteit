import { ProjectId } from "@noteit/domain/project/project.id";
import { TaskId } from "@noteit/domain/task/task.id";
import { UserId } from "@noteit/domain/user/user.id";
import { IconAdjustmentsHorizontal, IconCheck, IconCopy } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { NoteAttachments } from "@/components/note-attachments.tsx";
import { NoteTime, useNow } from "@/components/note-time.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { taskContext } from "@/queries.ts";

export const Route = createFileRoute(
  "/_signed-in/spaces/$spaceId/projects/$projectId/tasks/$taskId",
)({
  validateSearch: (search: Record<string, unknown>): { outdated?: "show" } =>
    search["outdated"] === "show" ? { outdated: "show" } : {},
  component: Task,
});

function CopyTaskId({ taskId }: { taskId: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Copy task id"
            onClick={() => void navigator.clipboard.writeText(taskId).then(() => setCopied(true))}
          />
        }
      >
        {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
      </TooltipTrigger>
      <TooltipContent>Copy task id</TooltipContent>
    </Tooltip>
  );
}

function ViewOptions({
  showOutdated,
  onShowOutdated,
}: {
  showOutdated: boolean;
  onShowOutdated: (show: boolean) => void;
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label="View options" />}
            />
          }
        >
          <IconAdjustmentsHorizontal aria-hidden />
        </TooltipTrigger>
        <TooltipContent>View options</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuCheckboxItem checked={showOutdated} onCheckedChange={onShowOutdated}>
          Show out-of-date notes
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Task() {
  const { reads } = Route.useRouteContext();
  const { spaceId, projectId, taskId } = Route.useParams();
  const { outdated } = Route.useSearch();
  const navigate = Route.useNavigate();
  const now = useNow();
  const at = {
    spaceId: UserId.make(spaceId),
    projectId: ProjectId.make(projectId),
    taskId: TaskId.make(taskId),
  };
  const context = useQuery(taskContext(reads, at.spaceId, at.projectId, at.taskId));
  if (context.isPending) return <Skeleton aria-label="Loading task" className="h-48" />;
  if (context.isError)
    return <ReadError error={context.error} onRetry={() => void context.refetch()} />;
  const { task, notes } = context.data;
  const showOutdated = outdated === "show";
  const hasOutdated = notes.some((note) => note.replacedBy !== null);
  const shown = showOutdated ? notes : notes.filter((note) => note.replacedBy === null);
  return (
    <>
      <header className="flex items-center gap-2">
        <StatusIcon status={task.status} />
        <h1 className="font-heading text-lg font-medium">{task.title}</h1>
        <CopyTaskId taskId={task.taskId} />
        {hasOutdated && (
          <ViewOptions
            showOutdated={showOutdated}
            onShowOutdated={(show) => void navigate({ search: show ? { outdated: "show" } : {} })}
          />
        )}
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
            {shown.map((note) => (
              <li key={note.noteId}>
                <Card className={note.replacedBy === null ? undefined : "text-muted-foreground"}>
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
                    {(note.addedAt !== null || note.editedAt !== null) && (
                      <p className="flex gap-1 text-xs text-muted-foreground">
                        {note.addedAt !== null && <NoteTime at={note.addedAt} now={now} />}
                        {note.addedAt !== null && note.editedAt !== null && (
                          <span aria-hidden>·</span>
                        )}
                        {note.editedAt !== null && (
                          <span>
                            edited <NoteTime at={note.editedAt} now={now} />
                          </span>
                        )}
                      </p>
                    )}
                    <NoteAttachments at={at} attachments={note.attachments} />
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
