import type { AttachmentScope } from "@noteit/domain/note/attachment-path";
import type { Reference } from "@noteit/domain/reference/reference";
import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import { TaskId } from "@noteit/domain/task/task.id";
import {
  IconAdjustmentsHorizontal,
  IconBookmark,
  IconCheck,
  IconCopy,
  IconLayoutSidebarRight,
  IconExternalLink,
  IconMarkdown,
  IconRobot,
  IconAlignLeft,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as Record from "effect/Record";
import * as Result from "effect/Result";
import { useEffect, useId, useState } from "react";
import { Markdown } from "@/components/markdown.tsx";
import { Attachments } from "@/components/attachments.tsx";
import { useNow } from "@/components/entry-time.tsx";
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
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useReplaceStaleSlug } from "@/hooks/use-replace-stale-slug.ts";
import { useIsWideScreen } from "@/hooks/use-wide-screen.ts";
import { taskLink } from "@/links.ts";
import type { NoteitReads } from "@/noteit-reads.ts";
import { taskContext } from "@/queries.ts";

export interface ViewSearch {
  readonly removed?: "show";
}

type ViewKey = keyof ViewSearch;
type View = { readonly [K in ViewKey]: boolean };
type ViewParams = { readonly [K in ViewKey]?: unknown };

const viewOptions: {
  readonly [K in ViewKey]: {
    readonly label: string;
    readonly appliesTo: (context: TaskContextResult) => boolean;
  };
} = {
  removed: {
    label: "Show removed references",
    appliesTo: ({ references }) => references.some((reference) => reference.removed),
  },
};

const viewOf = (search: ViewParams): View =>
  Record.map(viewOptions, (_, key) => search[key] === "show");

const searchOf = (view: View): ViewSearch =>
  Record.filterMap(view, (shown) => (shown ? Result.succeed("show") : Result.failVoid));

export const Route = createFileRoute("/_signed-in/tasks/$taskId/{-$slug}")({
  validateSearch: (search: ViewParams): ViewSearch => searchOf(viewOf(search)),
  component: Task,
  staticData: { sidePane: DetailsPane },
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

const hasDetails = (context: TaskContextResult): boolean =>
  context.task.requestedBy.length > 0 || hasConnections(context);

function TaskDetails({
  context,
  reads,
  now,
}: {
  context: TaskContextResult;
  reads: NoteitReads;
  now: number;
}) {
  return (
    <div className="flex flex-col gap-6">
      <RequestedBy reads={reads} requestedBy={context.task.requestedBy} />
      <TaskConnections context={context} reads={reads} now={now} />
    </div>
  );
}

function DetailsSheet({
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
            <SheetTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Details" />} />
          }
        >
          <IconLayoutSidebarRight aria-hidden />
        </TooltipTrigger>
        <TooltipContent>Details</TooltipContent>
      </Tooltip>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle id={titleId}>Details</SheetTitle>
        </SheetHeader>
        <div className="px-4">
          <TaskDetails context={context} reads={reads} now={now} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ViewOptions({
  keys,
  view,
  onChange,
}: {
  keys: ReadonlyArray<ViewKey>;
  view: View;
  onChange: (view: View) => void;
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
        {keys.map((key) => (
          <DropdownMenuCheckboxItem
            key={key}
            checked={view[key]}
            onCheckedChange={(shown) => onChange({ ...view, [key]: shown })}
          >
            {viewOptions[key].label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ReferenceEntry({ reference, at }: { reference: Reference; at: AttachmentScope }) {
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
  at: AttachmentScope;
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

function DetailsPane() {
  const { reads } = Route.useRouteContext();
  const { taskId } = Route.useParams();
  const context = useQuery(taskContext(reads, TaskId.make(taskId)));
  const wide = useIsWideScreen();
  const now = useNow();
  const headingId = useId();
  if (!wide || !context.isSuccess || !hasDetails(context.data)) return null;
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
          Details
        </h2>
      </SidebarHeader>
      <SidebarContent className="p-2">
        <TaskDetails context={context.data} reads={reads} now={now} />
      </SidebarContent>
    </Sidebar>
  );
}

function Task() {
  const { reads, me } = Route.useRouteContext();
  const { taskId } = Route.useParams();
  const view = viewOf(Route.useSearch());
  const navigate = Route.useNavigate();
  const now = useNow();
  const wide = useIsWideScreen();
  const context = useQuery(taskContext(reads, TaskId.make(taskId)));
  useReplaceStaleSlug(context.isSuccess ? taskLink(context.data.task) : undefined);
  if (context.isPending) return <Skeleton aria-label="Loading task" className="h-48" />;
  if (context.isError)
    return <ReadError error={context.error} onRetry={() => void context.refetch()} />;
  const { project, task, references } = context.data;
  const at = { spaceId: me.userId, projectId: project.projectId, taskId: task.taskId };
  const shownReferences = references.filter((reference) => view.removed || !reference.removed);
  const applicableViews = Record.keys(viewOptions).filter((key) =>
    viewOptions[key].appliesTo(context.data),
  );
  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <StatusIcon status={task.status} />
            <h1 className="font-heading text-lg font-medium">{task.title}</h1>
            {task.blocked && <Badge variant="destructive">Blocked</Badge>}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <CopyTask forAgent={taskForAgent(project, task)} inMarkdown={taskAsMarkdown(task)} />
          {!wide && hasDetails(context.data) && (
            <DetailsSheet context={context.data} reads={reads} now={now} />
          )}
          {applicableViews.length > 0 && (
            <ViewOptions
              keys={applicableViews}
              view={view}
              onChange={(next) => void navigate({ search: searchOf(next) })}
            />
          )}
        </div>
      </header>
      <section aria-labelledby="description" className="flex flex-col gap-2">
        <h2 id="description" className="sr-only">
          Description
        </h2>
        {task.description === "" ? (
          <Empty className="items-start border px-4 py-3 text-start">
            <EmptyHeader className="flex-row gap-2 text-muted-foreground">
              <IconAlignLeft aria-hidden className="size-4 shrink-0 -translate-y-px" />
              <EmptyDescription>No description</EmptyDescription>
            </EmptyHeader>
          </Empty>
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
      <References references={shownReferences} at={at} />
      <TaskActivity key={task.taskId} reads={reads} context={context.data} at={at} />
    </>
  );
}
