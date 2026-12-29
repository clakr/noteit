import type { AttachmentScope } from "@noteit/domain/note/attachment-path";
import type { NoteId } from "@noteit/domain/note/note.id";
import type { ShownNote } from "@noteit/domain/note/shown-note";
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
  IconRobot,
  IconUser,
  type TablerIcon,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { createTimelineController } from "@ui-sdk/react/timeline";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { type ReactElement, type ReactNode, useEffect, useId, useState } from "react";
import { flushSync } from "react-dom";
import {
  type ActivityKind,
  type ActivityLine,
  type BodyChange,
  type ShownActor,
  actorOf,
  activityLines,
  shownToReach,
  type TextPart,
} from "@/activity.ts";
import { NoteCard } from "@/components/note-card.tsx";
import { SourceChip } from "@/components/source-chip.tsx";
import { NoteTime, useNow } from "@/components/note-time.tsx";
import { ReadError } from "@/components/read-error.tsx";
import { connectionIcons } from "@/components/connection-label.tsx";
import { statusIcons } from "@/components/task-state.tsx";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

const firstPage = 5;
const pageSize = 10;
const highlightFor = 2000;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const toggled = (
  expanded: ReadonlySet<NoteId>,
  noteId: NoteId,
  open: boolean,
): ReadonlySet<NoteId> => {
  const next = new Set(expanded);
  if (open) next.add(noteId);
  else next.delete(noteId);
  return next;
};

const noteAnchor = (noteId: NoteId): string => `note-${noteId}`;

function Part({
  part,
  onJump,
}: {
  part: TextPart;
  onJump: (noteId: NoteId) => void;
}): ReactElement | string {
  if (typeof part === "string") return part;
  switch (part._tag) {
    case "NoteMention":
      return (
        <a
          href={`#${noteAnchor(part.noteId)}`}
          className="underline underline-offset-2"
          onClick={(event) => {
            event.preventDefault();
            onJump(part.noteId);
          }}
        >
          {part.excerpt}
        </a>
      );
    case "TaskMention":
      return part.title === undefined ? (
        <Link {...taskIdLink(part.taskId)} className="underline underline-offset-2">
          a task
        </Link>
      ) : (
        <Link
          {...taskLink({ taskId: part.taskId, title: part.title })}
          className="underline underline-offset-2"
        >
          {part.title}
        </Link>
      );
  }
}

function LineText({
  parts,
  onJump,
}: {
  parts: ReadonlyArray<TextPart>;
  onJump: (noteId: NoteId) => void;
}) {
  return parts.map((part, index) => <Part key={index} part={part} onJump={onJump} />);
}

function RevealButton({
  open,
  controls,
  onClick,
  children,
}: {
  open: boolean;
  controls: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="link"
      size="sm"
      className="h-auto self-start p-0 text-xs"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function BodyChangeToggle({ change }: { change: BodyChange }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="col-start-2 flex flex-col gap-2">
      <RevealButton open={open} controls={id} onClick={() => setOpen(!open)}>
        {open ? "Hide changes" : "Show changes"}
      </RevealButton>
      <div id={id} hidden={!open} className="flex flex-col gap-2 text-sm">
        {open && (
          <>
            <div>
              <p className="text-xs text-muted-foreground">New</p>
              <p className="whitespace-pre-wrap">{change.body}</p>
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

function NoteAtEntry({
  note,
  at,
  open,
  onOpenChange,
  highlighted,
}: {
  note: ShownNote;
  at: AttachmentScope;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  highlighted: boolean;
}) {
  const id = useId();
  if (note.replacedBy === null)
    return <NoteCard note={note} at={at} className="col-start-2 my-1" highlighted={highlighted} />;
  return (
    <div className="col-start-2 my-1 flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <span className="text-sm text-muted-foreground">Replaced note</span>
        <RevealButton open={open} controls={id} onClick={() => onOpenChange(!open)}>
          {open ? "Hide" : "Show"}
        </RevealButton>
      </div>
      <div id={id} hidden={!open}>
        {open && (
          <NoteCard
            note={note}
            at={at}
            className="text-muted-foreground"
            highlighted={highlighted}
          />
        )}
      </div>
    </div>
  );
}

function ActorToggletip({ actor }: { actor: ShownActor }) {
  const Icon = actor.agent ? IconRobot : IconUser;
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="icon-xs" aria-label={actor.name} />}>
        <Icon aria-hidden />
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto">
        {actor.name}
      </PopoverContent>
    </Popover>
  );
}

function EntryDetails({ line, now }: { line: ActivityLine; now: number }) {
  return (
    <div className="col-start-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <ActorToggletip actor={actorOf(line.entry)} />
      <SourceChip source={line.entry.source} />
      <NoteTime
        at={line.entry.at}
        now={now}
        render={<TimelineTime dateTime={DateTime.formatIso(line.entry.at)} />}
      />
      {line.note?.editedAt != null && (
        <>
          <span aria-hidden>·</span>
          <span>
            edited <NoteTime at={line.note.editedAt} now={now} />
          </span>
        </>
      )}
    </div>
  );
}

function ActivityTimeline({
  lines,
  at,
}: {
  lines: ReadonlyArray<ActivityLine>;
  at: AttachmentScope;
}) {
  const now = useNow();
  const [expanded, setExpanded] = useState<ReadonlySet<NoteId>>(new Set());
  const [shown, setShown] = useState(firstPage);
  const [announcement, setAnnouncement] = useState("");
  const [controller] = useState(createTimelineController);
  const [highlighted, setHighlighted] = useState<Option.Option<NoteId>>(Option.none());
  useEffect(() => {
    if (Option.isNone(highlighted)) return;
    const timer = window.setTimeout(() => setHighlighted(Option.none()), highlightFor);
    return () => window.clearTimeout(timer);
  }, [highlighted]);
  const showMore = (count: number) => {
    const next = Math.min(lines.length, shown + count);
    const added = next - shown;
    setShown(next);
    setAnnouncement(added === 1 ? "1 more entry shown" : `${added} more entries shown`);
    const first = Arr.get(lines, shown);
    if (Option.isSome(first)) controller.focus(first.value.key);
  };
  const jumpTo = (noteId: NoteId) => {
    flushSync(() => {
      setShown(shownToReach(lines, shown, noteId));
      setExpanded(toggled(expanded, noteId, true));
    });
    const entry = document.getElementById(noteAnchor(noteId));
    if (entry === null) return;
    entry.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    entry.focus({ preventScroll: true });
    setHighlighted(Option.some(noteId));
  };
  const noteAt = (note: ShownNote) => (
    <NoteAtEntry
      note={note}
      at={at}
      open={expanded.has(note.noteId)}
      onOpenChange={(open) => setExpanded(toggled(expanded, note.noteId, open))}
      highlighted={Option.contains(highlighted, note.noteId)}
    />
  );
  return (
    <>
      <Timeline aria-labelledby="activity" controller={controller}>
        {lines.slice(0, shown).map((line) => (
          <TimelineItem
            key={line.key}
            value={line.key}
            {...(line.note === undefined ? {} : { id: noteAnchor(line.note.noteId) })}
          >
            <Marker kind={line.kind} />
            <TimelineConnector />
            <TimelineTitle>
              <LineText parts={line.text} onJump={jumpTo} />
            </TimelineTitle>
            {line.entry.reason !== undefined && (
              <TimelineDescription className="col-start-2 text-sm">
                {line.entry.reason}
              </TimelineDescription>
            )}
            {line.note !== undefined && noteAt(line.note)}
            <EntryDetails line={line} now={now} />
            {line.change !== undefined && <BodyChangeToggle change={line.change} />}
          </TimelineItem>
        ))}
      </Timeline>
      {shown < lines.length && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => showMore(pageSize)}>
            Show {pageSize} more
          </Button>
          <Button variant="ghost" size="sm" onClick={() => showMore(lines.length)}>
            Show all ({lines.length})
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

export function TaskActivity({
  reads,
  context,
  at,
}: {
  reads: NoteitReads;
  context: TaskContextResult;
  at: AttachmentScope;
}) {
  const taskId = context.task.taskId;
  const activity = useQuery(taskActivity(reads, taskId));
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
        <ActivityTimeline
          lines={activityLines(activity.data, {
            taskId,
            knownTitles: knownTitles(context),
            notes: context.notes,
          })}
          at={at}
        />
      )}
    </section>
  );
}
