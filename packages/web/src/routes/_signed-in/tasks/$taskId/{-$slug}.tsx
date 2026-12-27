import type { AttachmentRef } from "@noteit/domain/note/attachment-path";
import type { ShownNote } from "@noteit/domain/note/shown-note";
import type { Reference } from "@noteit/domain/reference/reference";
import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import { TaskId } from "@noteit/domain/task/task.id";
import {
  IconAdjustmentsHorizontal,
  IconBookmark,
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconMarkdown,
  IconRobot,
  IconSitemap,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { Markdown } from "@/components/markdown.tsx";
import { Attachments } from "@/components/attachments.tsx";
import { NoteTime, useNow } from "@/components/note-time.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { TaskActivity } from "@/components/task-activity.tsx";
import { hasConnections, TaskConnections } from "@/components/task-connections.tsx";
import { RequestedBy } from "@/components/person-name.tsx";
import { StatusIcon } from "@/components/task-state.tsx";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useReplaceStaleSlug } from "@/hooks/use-replace-stale-slug.ts";
import { useIsWideScreen } from "@/hooks/use-wide-screen.ts";
import { taskLink } from "@/links.ts";
import type { NoteitReads } from "@/noteit-reads.ts";
import { taskContext } from "@/queries.ts";

export interface ViewSearch {
  readonly outdated?: "show";
  readonly removed?: "show";
}

const viewSearch = (view: { outdated: boolean; removed: boolean }): ViewSearch => ({
  ...(view.outdated ? { outdated: "show" } : {}),
  ...(view.removed ? { removed: "show" } : {}),
});

export const Route = createFileRoute("/_signed-in/tasks/$taskId/{-$slug}")({
  validateSearch: (search: Record<string, unknown>): ViewSearch =>
    viewSearch({ outdated: search["outdated"] === "show", removed: search["removed"] === "show" }),
  component: Task,
  staticData: { sidePane: ConnectionsPane },
});

const taskForAgent = (
  project: { projectId: string; name: string },
  task: { taskId: string; title: string },
): string =>
  `Task "${task.title}" in project "${project.name}"\n(projectId: ${project.projectId}, taskId: ${task.taskId})`;

const taskAsMarkdown = (task: { taskId: string; title: string }): string =>
  `[${task.title.replace(/[\\[\]]/g, (char) => `\\${char}`)}](${window.location.origin}/tasks/${task.taskId})`;

function CopyTask({ forAgent, inMarkdown }: { forAgent: string; inMarkdown: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(() => setCopied(true));
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label="Copy task" />}
            />
          }
        >
          {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
        </TooltipTrigger>
        <TooltipContent>Copy task</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuItem onClick={() => copy(forAgent)}>
          <IconRobot aria-hidden />
          For an agent
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => copy(inMarkdown)}>
          <IconMarkdown aria-hidden />
          In Markdown
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ConnectionsSheet({
  context,
  reads,
  now,
}: {
  context: TaskContextResult;
  reads: NoteitReads;
  now: number;
}) {
  const titleId = useId();
  return (
    <Sheet>
      <Tooltip>
        <TooltipTrigger
          render={
            <SheetTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label="Connections" />}
            />
          }
        >
          <IconSitemap aria-hidden />
        </TooltipTrigger>
        <TooltipContent>Connections</TooltipContent>
      </Tooltip>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle id={titleId}>Connections</SheetTitle>
        </SheetHeader>
        <div className="px-4">
          <TaskConnections context={context} reads={reads} now={now} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

interface ViewOption {
  readonly label: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
}

function ViewOptions({ options }: { options: ReadonlyArray<ViewOption> }) {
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
        {options.map(({ label, checked, onCheckedChange }) => (
          <DropdownMenuCheckboxItem key={label} checked={checked} onCheckedChange={onCheckedChange}>
            {label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const earlierVersions = (
  notes: ReadonlyArray<ShownNote>,
  noteId: ShownNote["noteId"],
): ReadonlyArray<ShownNote> =>
  notes
    .filter((note) => note.replacedBy === noteId)
    .toReversed()
    .flatMap((note) => [note, ...earlierVersions(notes, note.noteId)]);

function NoteTimes({ note, now }: { note: ShownNote; now: number }) {
  if (note.addedAt === null && note.editedAt === null) return null;
  return (
    <p className="flex justify-end gap-1 text-xs text-muted-foreground">
      {note.addedAt !== null && <NoteTime at={note.addedAt} now={now} />}
      {note.addedAt !== null && note.editedAt !== null && <span aria-hidden>·</span>}
      {note.editedAt !== null && (
        <span>
          edited <NoteTime at={note.editedAt} now={now} />
        </span>
      )}
    </p>
  );
}

function NoteEntry({
  note,
  at,
  now,
}: {
  note: ShownNote;
  at: Omit<AttachmentRef, "attachmentId">;
  now: number;
}) {
  return (
    <>
      <Card className={note.replacedBy === null ? undefined : "text-muted-foreground"}>
        <CardContent className="flex flex-col gap-2">
          {(note.fyi !== null || note.late) && (
            <div className="flex gap-1">
              {note.fyi !== null && <Badge variant="secondary">FYI {note.fyi.status}</Badge>}
              {note.late && <Badge variant="secondary">after completion</Badge>}
            </div>
          )}
          <Markdown source={note.body} />
          <Attachments at={at} attachments={note.attachments} />
        </CardContent>
      </Card>
      <NoteTimes note={note} now={now} />
    </>
  );
}

function ReferenceEntry({
  reference,
  at,
}: {
  reference: Reference;
  at: Omit<AttachmentRef, "attachmentId">;
}) {
  return (
    <Card className={reference.removed ? "text-muted-foreground" : undefined}>
      <CardContent className="flex flex-col gap-2">
        {(reference.removed || reference.late) && (
          <div className="flex gap-1">
            {reference.removed && <Badge variant="secondary">removed</Badge>}
            {reference.late && <Badge variant="secondary">after completion</Badge>}
          </div>
        )}
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <IconBookmark aria-hidden className="size-4 shrink-0" />
          {reference.url === null ? (
            reference.title
          ) : (
            <a
              href={reference.url}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
            >
              {reference.title}
              <IconExternalLink aria-hidden className="size-3.5 shrink-0" />
            </a>
          )}
        </h3>
        {reference.body !== null && <Markdown source={reference.body} />}
        <Attachments at={at} attachments={reference.files} />
      </CardContent>
    </Card>
  );
}

function References({
  references,
  at,
}: {
  references: ReadonlyArray<Reference>;
  at: Omit<AttachmentRef, "attachmentId">;
}) {
  if (references.length === 0) return null;
  return (
    <section aria-labelledby="references" className="flex flex-col gap-2">
      <h2 id="references" className="text-sm font-medium text-muted-foreground">
        References<span aria-hidden="true"> · {references.length}</span>
      </h2>
      <ol aria-labelledby="references" className="flex flex-col gap-4">
        {references.map((reference) => (
          <li key={reference.referenceId}>
            <ReferenceEntry reference={reference} at={at} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function ConnectionsPane() {
  const { reads } = Route.useRouteContext();
  const { taskId } = Route.useParams();
  const context = useQuery(taskContext(reads, TaskId.make(taskId)));
  const wide = useIsWideScreen();
  const now = useNow();
  const headingId = useId();
  if (!wide || !context.isSuccess || !hasConnections(context.data)) return null;
  return (
    <Sidebar
      side="right"
      collapsible="none"
      role="complementary"
      aria-labelledby={headingId}
      className="sticky top-0 h-svh w-[28rem] border-l"
    >
      <SidebarHeader className="h-12 justify-center border-b px-4">
        <h2 id={headingId} className="font-medium">
          Connections
        </h2>
      </SidebarHeader>
      <SidebarContent className="p-2">
        <TaskConnections context={context.data} reads={reads} now={now} />
      </SidebarContent>
    </Sidebar>
  );
}

function Task() {
  const { reads, me } = Route.useRouteContext();
  const { taskId } = Route.useParams();
  const { outdated, removed } = Route.useSearch();
  const navigate = Route.useNavigate();
  const now = useNow();
  const wide = useIsWideScreen();
  const context = useQuery(taskContext(reads, TaskId.make(taskId)));
  useReplaceStaleSlug(context.isSuccess ? taskLink(context.data.task) : undefined);
  if (context.isPending) return <Skeleton aria-label="Loading task" className="h-48" />;
  if (context.isError)
    return <ReadError error={context.error} onRetry={() => void context.refetch()} />;
  const { project, task, notes, references } = context.data;
  const at = { spaceId: me.userId, projectId: project.projectId, taskId: task.taskId };
  const showOutdated = outdated === "show";
  const currentNotes = notes.filter((note) => note.replacedBy === null);
  const hasOutdated = currentNotes.length < notes.length;
  const showRemoved = removed === "show";
  const hasRemoved = references.some((reference) => reference.removed);
  const shownReferences = references.filter((reference) => showRemoved || !reference.removed);
  const view = { outdated: showOutdated, removed: showRemoved };
  const viewOptions: ReadonlyArray<ViewOption> = [
    ...(hasOutdated
      ? [
          {
            label: "Show out-of-date notes",
            checked: showOutdated,
            onCheckedChange: (show: boolean) =>
              void navigate({ search: viewSearch({ ...view, outdated: show }) }),
          },
        ]
      : []),
    ...(hasRemoved
      ? [
          {
            label: "Show removed references",
            checked: showRemoved,
            onCheckedChange: (show: boolean) =>
              void navigate({ search: viewSearch({ ...view, removed: show }) }),
          },
        ]
      : []),
  ];
  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <StatusIcon status={task.status} />
            <h1 className="font-heading text-lg font-medium">{task.title}</h1>
            {task.blocked && <Badge variant="destructive">Blocked</Badge>}
          </div>
          <RequestedBy reads={reads} requestedBy={task.requestedBy} />
        </div>
        <div className="flex items-center gap-1">
          <CopyTask forAgent={taskForAgent(project, task)} inMarkdown={taskAsMarkdown(task)} />
          {!wide && hasConnections(context.data) && (
            <ConnectionsSheet context={context.data} reads={reads} now={now} />
          )}
          {viewOptions.length > 0 && <ViewOptions options={viewOptions} />}
        </div>
      </header>
      <section aria-labelledby="description" className="flex flex-col gap-2">
        <h2 id="description" className="sr-only">
          Description
        </h2>
        {task.description === "" ? (
          <p className="text-sm text-muted-foreground">No description.</p>
        ) : (
          <Markdown source={task.description} />
        )}
      </section>
      {task.completion?.outcome != null && (
        <section aria-labelledby="outcome" className="flex flex-col gap-2">
          <h2 id="outcome" className="text-sm font-medium text-muted-foreground">
            Outcome
          </h2>
          <Markdown source={task.completion.outcome} />
        </section>
      )}
      <section aria-labelledby="notes" className="flex flex-col gap-2">
        <h2 id="notes" className="text-sm font-medium text-muted-foreground">
          Notes
          {currentNotes.length > 0 && <span aria-hidden="true"> · {currentNotes.length}</span>}
        </h2>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        ) : (
          <ol aria-labelledby="notes" className="flex flex-col gap-4">
            {currentNotes.map((note) => {
              const earlier = showOutdated ? earlierVersions(notes, note.noteId) : [];
              return (
                <li key={note.noteId} className="flex flex-col gap-2">
                  <NoteEntry note={note} at={at} now={now} />
                  {earlier.length > 0 && (
                    <ol
                      aria-label="Earlier versions"
                      className="ml-2 flex flex-col gap-2 border-l-2 pl-4"
                    >
                      {earlier.map((version) => (
                        <li key={version.noteId} className="flex flex-col gap-1">
                          <NoteEntry note={version} at={at} now={now} />
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <References references={shownReferences} at={at} />
      <TaskActivity reads={reads} context={context.data} />
    </>
  );
}
