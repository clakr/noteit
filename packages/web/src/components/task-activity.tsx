import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import type { TaskId } from "@noteit/domain/task/task.id";
import {
  IconAlignLeft,
  IconArrowsMove,
  IconBookmark,
  IconCalendar,
  IconFlag,
  IconInfoCircle,
  IconMessage,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconUser,
  type TablerIcon,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import { useId, useState } from "react";
import {
  type ActivityKind,
  type ActivityLine,
  aboutOf,
  activityLines,
  type TextPart,
} from "@/activity.ts";
import { NoteTime, useNow } from "@/components/note-time.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { connectionIcons } from "@/components/connection-label.tsx";
import { statusIcons } from "@/components/task-state.tsx";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Timeline,
  TimelineConnector,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle,
} from "@/components/ui/timeline";
import { taskIdLink, taskLink } from "@/links.ts";
import type { NoteitReads } from "@/noteit-reads.ts";
import { taskActivity } from "@/queries.ts";

interface MarkerIcon {
  readonly Icon: TablerIcon;
  readonly muted: boolean;
}

const shown = (Icon: TablerIcon): MarkerIcon => ({ Icon, muted: false });
const removed = (Icon: TablerIcon): MarkerIcon => ({ Icon, muted: true });

const markerIcons = {
  TaskCreated: shown(IconPlus),
  TaskStarted: shown(statusIcons["in progress"].Icon),
  TaskStopped: shown(statusIcons.open.Icon),
  TaskCompleted: shown(statusIcons.completed.Icon),
  TaskReopened: shown(statusIcons.open.Icon),
  TaskRetitled: shown(IconPencil),
  TaskDescriptionEdited: shown(IconAlignLeft),
  TaskPrioritySet: shown(IconFlag),
  TaskMoved: shown(IconArrowsMove),
  TaskRevisitSet: shown(IconCalendar),
  RequestedBySet: shown(IconUser),
  BlockerAdded: shown(connectionIcons.blocking),
  BlockerRemoved: removed(connectionIcons.blocking),
  FollowUpOfAdded: shown(connectionIcons.followUps),
  FollowUpOfRemoved: removed(connectionIcons.followUps),
  RelatesToAdded: shown(connectionIcons.relatesTo),
  RelatesToRemoved: removed(connectionIcons.relatesTo),
  WaitingOnAdded: shown(connectionIcons.waitingOn),
  WaitingOnCleared: removed(connectionIcons.waitingOn),
  NoteAdded: shown(IconMessage),
  NoteEdited: shown(IconMessage),
  NoteReplaced: shown(IconMessage),
  FyiAdded: shown(IconInfoCircle),
  FyiResolved: removed(IconInfoCircle),
  FilesAttached: shown(IconPaperclip),
  AttachmentDeleted: removed(IconPaperclip),
  ReferenceAdded: shown(IconBookmark),
  ReferenceRemoved: removed(IconBookmark),
} satisfies Record<ActivityKind, MarkerIcon>;

function Marker({ kind }: { kind: ActivityKind }) {
  const { Icon, muted } = markerIcons[kind];
  return (
    <TimelineMarker {...(muted ? { "data-muted": "" } : {})}>
      <Icon aria-hidden />
    </TimelineMarker>
  );
}

const knownTitles = (context: TaskContextResult): ReadonlyMap<TaskId, string> => {
  const { relations } = context;
  return new Map(
    [
      context.task,
      ...context.ancestors,
      ...context.subtree,
      ...context.siblings,
      ...relations.blockedBy,
      ...relations.blocks,
      ...relations.followUpOf,
      ...relations.followedUpBy,
      ...relations.relatesTo,
    ].map((task) => [task.taskId, task.title]),
  );
};

function LineText({ parts }: { parts: ReadonlyArray<TextPart> }) {
  return parts.map((part, index) =>
    typeof part === "string" ? (
      part
    ) : part.title === undefined ? (
      <Link key={index} {...taskIdLink(part.taskId)} className="underline underline-offset-2">
        a task
      </Link>
    ) : (
      <Link
        key={index}
        {...taskLink({ taskId: part.taskId, title: part.title })}
        className="underline underline-offset-2"
      >
        {part.title}
      </Link>
    ),
  );
}

function DescriptionChange({ change }: { change: NonNullable<ActivityLine["descriptionChange"]> }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="col-start-2 flex flex-col gap-2">
      <Button
        variant="link"
        size="sm"
        className="h-auto self-start p-0 text-xs"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide changes" : "Show changes"}
      </Button>
      <div id={id} hidden={!open} className="flex flex-col gap-2 text-sm">
        {open && (
          <>
            <div>
              <p className="text-xs text-muted-foreground">New</p>
              <p className="whitespace-pre-wrap">{change.description}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Previous</p>
              <p className="whitespace-pre-wrap">{change.previous}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function TaskActivity({
  reads,
  context,
}: {
  reads: NoteitReads;
  context: TaskContextResult;
}) {
  const taskId = context.task.taskId;
  const activity = useQuery(taskActivity(reads, taskId));
  const now = useNow();
  return (
    <section aria-labelledby="activity" className="flex flex-col gap-2">
      <h2 id="activity" className="text-sm font-medium text-muted-foreground">
        Activity
      </h2>
      {activity.isPending ? (
        <Skeleton aria-label="Loading activity" className="h-24" />
      ) : activity.isError ? (
        <ReadError error={activity.error} onRetry={() => void activity.refetch()} />
      ) : (
        <Timeline aria-labelledby="activity">
          {activityLines(activity.data, { taskId, knownTitles: knownTitles(context) }).map(
            (line) => (
              <TimelineItem key={line.key}>
                <Marker kind={line.kind} />
                <TimelineConnector />
                <TimelineTitle>
                  <LineText parts={line.text} />
                </TimelineTitle>
                <div className="col-start-2 flex flex-wrap items-baseline gap-1 text-xs text-muted-foreground">
                  <TimelineDescription render={<span />}>{aboutOf(line.entry)}</TimelineDescription>
                  <span aria-hidden>·</span>
                  <NoteTime
                    at={line.entry.at}
                    now={now}
                    render={<TimelineTime dateTime={DateTime.formatIso(line.entry.at)} />}
                  />
                </div>
                {line.descriptionChange !== undefined && (
                  <DescriptionChange change={line.descriptionChange} />
                )}
              </TimelineItem>
            ),
          )}
        </Timeline>
      )}
    </section>
  );
}
