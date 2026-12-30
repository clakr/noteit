import { ProjectId } from "@noteit/domain/project/project.id";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, type HistoryState, useLocation } from "@tanstack/react-router";
import * as Record from "effect/Record";
import { useId } from "react";
import { ProjectTree, withMatchesVisible } from "@/components/project-tree.tsx";
import { TaskList } from "@/components/task-list.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useReplaceStaleAddress } from "@/hooks/use-replace-stale-address.ts";
import { projectLink, taskLink } from "@/links.ts";
import {
  activeChoices,
  defaultView,
  emptyReason,
  type EmptyReason,
  isByDay,
  type ProjectSearch,
  type ProjectView,
  type RawProjectSearch,
  searchOf,
  type Show,
  showLabels,
  sortLabels,
  viewOf,
} from "@/project-view.ts";
import { projectOutline } from "@/queries.ts";

declare module "@tanstack/react-router" {
  interface HistoryState {
    projectTreeExpanded?: string[];
    projectDaysCollapsed?: string[];
  }
}

export const Route = createFileRoute("/_signed-in/projects/$projectId/{-$slug}")({
  validateSearch: (search: RawProjectSearch): ProjectSearch => searchOf(viewOf(search)),
  component: Project,
});

function ViewOptions({
  view,
  onChange,
}: {
  view: ProjectView;
  onChange: (view: ProjectView) => void;
}) {
  const sortHint = useId();
  return (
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
        <DropdownMenuRadioGroup
          aria-describedby={sortHint}
          value={view.sort}
          onValueChange={(sort) => onChange(viewOf({ ...view, sort }))}
        >
          <DropdownMenuLabel>Sort</DropdownMenuLabel>
          {Record.toEntries(sortLabels).map(([sort, label]) => (
            <DropdownMenuRadioItem key={sort} value={sort}>
              {label}
            </DropdownMenuRadioItem>
          ))}
          <p id={sortHint} className="px-2 py-1.5 text-xs text-muted-foreground">
            The created sorts group tasks by day.
          </p>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={view.show}
          onValueChange={(show) => onChange(viewOf({ ...view, show }))}
        >
          <DropdownMenuLabel>Show</DropdownMenuLabel>
          {Record.toEntries(showLabels).map(([show, label]) => (
            <DropdownMenuRadioItem key={show} value={show}>
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ActiveChoices({
  choices,
  onReset,
}: {
  choices: ReadonlyArray<string>;
  onReset: () => void;
}) {
  if (choices.length === 0) return null;
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <ul aria-label="Active view options" className="flex min-w-0 flex-wrap gap-x-3">
        {choices.map((choice) => (
          <li key={choice}>{choice}</li>
        ))}
      </ul>
      <Button variant="outline" size="sm" onClick={onReset}>
        Reset
      </Button>
    </div>
  );
}

const emptyMessages: Readonly<
  Record<EmptyReason, { readonly title: string; readonly action?: { label: string; show: Show } }>
> = {
  "nothing yet": { title: "No sections or tasks yet" },
  "no tasks": { title: "No tasks" },
  "none left to start": {
    title: "No tasks left to start",
    action: { label: "Show open tasks", show: "open" },
  },
  "all completed": {
    title: "All tasks completed",
    action: { label: "Show all tasks", show: "all" },
  },
};

function NothingShown({ reason, onShow }: { reason: EmptyReason; onShow: (show: Show) => void }) {
  const { title, action } = emptyMessages[reason];
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
      </EmptyHeader>
      {action !== undefined && (
        <EmptyContent>
          <Button variant="outline" onClick={() => onShow(action.show)}>
            {action.label}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}

function Project() {
  const { reads } = Route.useRouteContext();
  const { projectId } = Route.useParams();
  const view = viewOf(Route.useSearch());
  const navigate = Route.useNavigate();
  const treeExpanded = useLocation({ select: (location) => location.state.projectTreeExpanded });
  const daysCollapsed = useLocation({ select: (location) => location.state.projectDaysCollapsed });
  const outline = useQuery(projectOutline(reads, ProjectId.make(projectId)));
  useReplaceStaleAddress(
    outline.isSuccess
      ? projectLink({ projectId: outline.data.project.id, name: outline.data.project.name })
      : undefined,
  );
  if (outline.isPending) return <Skeleton aria-label="Loading project" className="h-48" />;
  if (outline.isError)
    return <ReadError error={outline.error} onRetry={() => void outline.refetch()} />;
  const { project } = outline.data;
  const changeView = (next: ProjectView) =>
    void navigate({
      search: searchOf(next),
      state:
        treeExpanded === undefined || next.show === view.show
          ? true
          : (state) => ({
              ...state,
              projectTreeExpanded: withMatchesVisible(treeExpanded, outline.data, next.show),
            }),
    });
  const rememberInPage = (
    remembered: Pick<HistoryState, "projectTreeExpanded" | "projectDaysCollapsed">,
  ) =>
    void navigate({
      search: true,
      state: (state) => ({ ...state, ...remembered }),
      replace: true,
      resetScroll: false,
    });
  const reason = emptyReason(outline.data, view);
  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="min-w-0 font-heading text-lg font-medium wrap-anywhere">{project.name}</h1>
          {reason !== "nothing yet" && <ViewOptions view={view} onChange={changeView} />}
        </div>
        {reason !== "nothing yet" && (
          <ActiveChoices choices={activeChoices(view)} onReset={() => changeView(defaultView)} />
        )}
      </div>
      {reason !== undefined ? (
        <NothingShown reason={reason} onShow={(show) => changeView({ ...view, show })} />
      ) : isByDay(view) ? (
        <TaskList
          outline={outline.data}
          view={view}
          collapsedDays={daysCollapsed ?? []}
          onCollapsedDaysChange={(collapsed) => rememberInPage({ projectDaysCollapsed: collapsed })}
        />
      ) : (
        <ProjectTree
          outline={outline.data}
          show={view.show}
          expanded={treeExpanded}
          onExpandedChange={(expanded) => rememberInPage({ projectTreeExpanded: expanded })}
          onOpenTask={(task) => void navigate(taskLink({ taskId: task.id, title: task.title }))}
        />
      )}
    </>
  );
}
