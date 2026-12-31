import type { ShownActivityEntry } from "@noteit/domain/activity/task-activity-log.query";
import { LabelAdded } from "@noteit/domain/label/add-label.command";
import { LabelRemoved } from "@noteit/domain/label/remove-label.command";
import { FyiAdded } from "@noteit/domain/note/add-fyi.command";
import { NoteAdded } from "@noteit/domain/note/add-note.command";
import { FilesAttached } from "@noteit/domain/note/attach-files.command";
import { AttachmentDeleted } from "@noteit/domain/note/delete-attachment.command";
import { NoteEdited } from "@noteit/domain/note/edit-note.command";
import type { NoteId } from "@noteit/domain/note/note.id";
import type { ShownNote } from "@noteit/domain/note/shown-note";
import { NoteReplaced } from "@noteit/domain/note/replace-note.command";
import { FyiResolved } from "@noteit/domain/note/resolve-fyi.command";
import { ReferenceAdded } from "@noteit/domain/reference/add-reference.command";
import { ReferenceRemoved } from "@noteit/domain/reference/remove-reference.command";
import { BlockerAdded } from "@noteit/domain/task/add-blocker.command";
import { FollowUpOfAdded } from "@noteit/domain/task/add-follow-up-of.command";
import { RelatesToAdded } from "@noteit/domain/task/add-relates-to.command";
import { WaitingOnAdded } from "@noteit/domain/task/add-waiting-on.command";
import { WaitingOnCleared } from "@noteit/domain/task/clear-waiting-on.command";
import { TaskCompleted } from "@noteit/domain/task/complete-task.command";
import { TaskCreated } from "@noteit/domain/task/create-task.command";
import { TaskDescriptionEdited, TaskRetitled } from "@noteit/domain/task/edit-task.command";
import { type PriorityLevel, Untriaged } from "@noteit/domain/task/priority-level";
import { BlockerRemoved } from "@noteit/domain/task/remove-blocker.command";
import { FollowUpOfRemoved } from "@noteit/domain/task/remove-follow-up-of.command";
import { RelatesToRemoved } from "@noteit/domain/task/remove-relates-to.command";
import { TaskMoved } from "@noteit/domain/task/move-task.command";
import { TaskReopened } from "@noteit/domain/task/reopen-task.command";
import { RequestedBySet } from "@noteit/domain/task/set-requested-by.command";
import { TaskRevisitSet } from "@noteit/domain/task/set-revisit.command";
import { TaskPrioritySet } from "@noteit/domain/task/set-task-priority.command";
import { TaskStarted } from "@noteit/domain/task/start-task.command";
import { TaskStopped } from "@noteit/domain/task/stop-task.command";
import type { TaskId } from "@noteit/domain/task/task.id";
import type { WaitTarget } from "@noteit/domain/task/wait";
import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import { firstLineText } from "@/markdown.ts";

export type Entry = typeof ShownActivityEntry.Type;

const logged = <F extends Schema.Struct.Fields & { readonly actor: Schema.Top }>(event: {
  readonly fields: F;
}) =>
  Schema.Struct(event.fields).mapFields((fields) =>
    Struct.omit(fields, ["actor", "reason", "source", "session"]),
  );

export const LoggedEvent = Schema.Union([
  logged(TaskCreated),
  logged(TaskStarted),
  logged(TaskStopped),
  logged(TaskRetitled),
  logged(TaskPrioritySet),
  logged(TaskDescriptionEdited),
  logged(TaskMoved),
  logged(TaskRevisitSet),
  logged(RequestedBySet),
  logged(TaskCompleted),
  logged(TaskReopened),
  logged(BlockerAdded),
  logged(BlockerRemoved),
  logged(FollowUpOfAdded),
  logged(FollowUpOfRemoved),
  logged(RelatesToAdded),
  logged(RelatesToRemoved),
  logged(WaitingOnAdded),
  logged(WaitingOnCleared),
  logged(LabelAdded),
  logged(LabelRemoved),
  logged(NoteAdded),
  logged(NoteEdited),
  logged(NoteReplaced),
  logged(FyiAdded),
  logged(FyiResolved),
  logged(FilesAttached),
  logged(AttachmentDeleted),
  logged(ReferenceAdded),
  logged(ReferenceRemoved),
]);
type LoggedEvent = typeof LoggedEvent.Type;
export type ActivityKind = LoggedEvent["_tag"];

const decodeEvent = Schema.decodeUnknownResult(LoggedEvent);

export interface TaskMention {
  readonly _tag: "TaskMention";
  readonly taskId: TaskId;
  readonly title: string | undefined;
}

export interface NoteMention {
  readonly _tag: "NoteMention";
  readonly noteId: NoteId;
  readonly excerpt: string;
}

export type TextPart = string | TaskMention | NoteMention;

export interface TextChange {
  readonly text: string;
  readonly previous: string;
}

export interface ActivityLine {
  readonly key: string;
  readonly kind: ActivityKind;
  readonly entry: Entry;
  readonly text: ReadonlyArray<TextPart>;
  readonly change?: TextChange;
  readonly note?: ShownNote;
}

interface FieldValues {
  readonly title: string;
  readonly priority: PriorityLevel;
  readonly parentId: TaskId | null;
  readonly revisitOn: string | null;
  readonly requestedBy: number;
}

const fieldsBeforeCreated: FieldValues = {
  title: "",
  priority: Untriaged,
  parentId: null,
  revisitOn: null,
  requestedBy: 0,
};

const priorityLabel = (level: PriorityLevel): string =>
  level === Untriaged ? "Untriaged" : level.toUpperCase();

const fieldChange = (field: string, from: string, to: string) => `${field}: ${from} → ${to}`;

const replay = (state: FieldValues, event: LoggedEvent): FieldValues => {
  switch (event._tag) {
    case "TaskCreated":
      return { ...state, title: event.title, parentId: event.parentId };
    case "TaskRetitled":
      return { ...state, title: event.title };
    case "TaskPrioritySet":
      return { ...state, priority: event.level };
    case "TaskMoved":
      return { ...state, parentId: event.parentId };
    case "TaskRevisitSet":
      return { ...state, revisitOn: event.revisitOn };
    case "TaskCompleted":
      return { ...state, revisitOn: event.revisitOn ?? null };
    case "TaskReopened":
      return { ...state, revisitOn: null };
    case "RequestedBySet":
      return { ...state, requestedBy: event.requestedBy.length };
    default:
      return state;
  }
};

interface TaskOnPage {
  readonly taskId: TaskId;
  readonly knownTitles: ReadonlyMap<TaskId, string>;
  readonly notes: ReadonlyArray<ShownNote>;
  readonly outcome: string | null;
}

const people = (count: number): string =>
  count === 0 ? "nobody" : count === 1 ? "a person" : `${count} people`;

const waitTarget = (on: WaitTarget): string => (on._tag === "Person" ? "a person" : on.text);

const excerptLength = 40;

const excerptOf = (text: string): string => {
  const chars = [...text];
  return chars.length > excerptLength
    ? `${chars.slice(0, excerptLength).join("").trimEnd()}…`
    : text;
};

const noteParts = (
  noteId: NoteId,
  cards: ReadonlyMap<NoteId, ShownNote>,
): ReadonlyArray<TextPart> =>
  Option.fromUndefinedOr(cards.get(noteId)).pipe(
    Option.flatMap((note) => firstLineText(note.body)),
    Option.match({
      onNone: () => ["a note"],
      onSome: (text) => ["“", { _tag: "NoteMention", noteId, excerpt: excerptOf(text) }, "”"],
    }),
  );

const replacementText = (
  noteId: NoteId,
  replacedBy: NoteId,
  cards: ReadonlyMap<NoteId, ShownNote>,
): ReadonlyArray<TextPart> => [
  "Note replaced: ",
  ...noteParts(noteId, cards),
  " → ",
  ...noteParts(replacedBy, cards),
];

const textOf = (
  before: FieldValues,
  event: LoggedEvent,
  onPage: TaskOnPage,
  cards: ReadonlyMap<NoteId, ShownNote>,
): ReadonlyArray<TextPart> => {
  const mention = (taskId: TaskId): TaskMention => ({
    _tag: "TaskMention",
    taskId,
    title: onPage.knownTitles.get(taskId),
  });
  const aboutThisTask = event.taskId === onPage.taskId;
  const parent = (parentId: TaskId | null): TextPart =>
    parentId === null ? "none" : mention(parentId);
  switch (event._tag) {
    case "TaskCreated":
      return ["Created"];
    case "TaskStarted":
      return ["Started"];
    case "TaskStopped":
      return ["Stopped"];
    case "TaskCompleted":
      return [
        event.outcome === undefined || event.outcome === onPage.outcome
          ? "Completed"
          : `Completed: ${event.outcome}`,
      ];
    case "TaskReopened":
      return ["Reopened"];
    case "TaskRetitled":
      return ["Title renamed"];
    case "TaskPrioritySet":
      return [fieldChange("Priority", priorityLabel(before.priority), priorityLabel(event.level))];
    case "TaskDescriptionEdited":
      return ["Description edited"];
    case "TaskMoved":
      return event.parentId === before.parentId
        ? ["Moved to another section"]
        : ["Parent: ", parent(before.parentId), " → ", parent(event.parentId)];
    case "TaskRevisitSet":
      return [fieldChange("Revisit", before.revisitOn ?? "none", event.revisitOn ?? "none")];
    case "RequestedBySet":
      return [
        fieldChange("Requested by", people(before.requestedBy), people(event.requestedBy.length)),
      ];
    case "BlockerAdded":
      return aboutThisTask
        ? ["Blocked by ", mention(event.blockerId)]
        : ["Blocks ", mention(event.taskId)];
    case "BlockerRemoved":
      return aboutThisTask
        ? ["No longer blocked by ", mention(event.blockerId)]
        : ["No longer blocks ", mention(event.taskId)];
    case "FollowUpOfAdded":
      return aboutThisTask
        ? ["Follow-up of ", mention(event.of)]
        : ["Followed up by ", mention(event.taskId)];
    case "FollowUpOfRemoved":
      return aboutThisTask
        ? ["No longer a follow-up of ", mention(event.of)]
        : ["No longer followed up by ", mention(event.taskId)];
    case "RelatesToAdded":
      return ["Relates to ", mention(aboutThisTask ? event.related.taskId : event.taskId)];
    case "RelatesToRemoved":
      return [
        "No longer relates to ",
        mention(aboutThisTask ? event.related.taskId : event.taskId),
      ];
    case "WaitingOnAdded":
      return [`Waiting on ${waitTarget(event.on)}`];
    case "WaitingOnCleared":
      return [`No longer waiting on ${waitTarget(event.on)}`];
    case "LabelAdded":
      return [
        event.replaced === undefined
          ? `Label added: ${event.name}`
          : fieldChange("Label replaced", event.replaced.name, event.name),
      ];
    case "LabelRemoved":
      return [`Label removed: ${event.name}`];
    case "NoteAdded":
      return ["Note added"];
    case "NoteEdited":
      return ["Note edited"];
    case "NoteReplaced":
      return replacementText(event.noteId, event.replacedBy, cards);
    case "FyiAdded":
      return ["FYI added"];
    case "FyiResolved":
      return ["FYI resolved"];
    case "FilesAttached":
      return [
        event.attachments.length === 1
          ? "1 file attached"
          : `${event.attachments.length} files attached`,
      ];
    case "AttachmentDeleted":
      return ["Attachment deleted"];
    case "ReferenceAdded":
      return ["Reference added"];
    case "ReferenceRemoved":
      return ["Reference removed"];
  }
};

const changeOf = (before: FieldValues, event: LoggedEvent): Option.Option<TextChange> => {
  switch (event._tag) {
    case "TaskRetitled":
      return Option.some({ text: event.title, previous: before.title });
    case "TaskDescriptionEdited":
      return Option.some({ text: event.description, previous: event.previousDescription });
    case "NoteEdited":
      return Option.some({ text: event.body, previous: event.previousBody });
    default:
      return Option.none();
  }
};

const cardOf = (event: LoggedEvent, notes: ReadonlyArray<ShownNote>) =>
  event._tag === "NoteAdded" || event._tag === "FyiAdded"
    ? Arr.findFirst(notes, (note) => note.noteId === event.noteId)
    : Option.none();

export const activityLines = (
  entries: ReadonlyArray<Entry>,
  onPage: TaskOnPage,
): ReadonlyArray<ActivityLine> => {
  const applied = Arr.filterMap(entries, (entry, index) =>
    entry.outcome._tag === "Applied"
      ? Result.succeed({ entry, index, event: entry.outcome.event })
      : Result.failVoid,
  );
  const decoded = Arr.filterMap(applied, ({ entry, index, event }) =>
    Result.map(decodeEvent(event), (logged) => ({
      entry,
      index,
      event: logged,
      card: cardOf(logged, onPage.notes),
    })),
  );
  const cards = new Map(
    Arr.getSomes(decoded.map(({ card }) => card)).map((note): readonly [NoteId, ShownNote] => [
      note.noteId,
      note,
    ]),
  );
  const [, lines] = Arr.mapAccum(
    decoded,
    fieldsBeforeCreated,
    (before, { entry, index, event, card }): readonly [FieldValues, ActivityLine] => [
      replay(before, event),
      {
        key: String(index),
        kind: event._tag,
        entry,
        text: textOf(before, event, onPage, cards),
        ...Option.match(changeOf(before, event), {
          onNone: () => ({}),
          onSome: (change) => ({ change }),
        }),
        ...Option.match(card, {
          onNone: () => ({}),
          onSome: (note) => ({ note }),
        }),
      },
    ],
  );
  return lines.toReversed();
};

export const completionWithLaterLines = (
  lines: ReadonlyArray<ActivityLine>,
): Option.Option<string> =>
  Arr.findFirst(
    lines,
    (line) => line.kind === "TaskCompleted" || line.kind === "TaskReopened",
  ).pipe(
    Option.filter((line) => line.kind === "TaskCompleted" && line !== lines[0]),
    Option.map((line) => line.key),
  );

export const shownToReach = (
  lines: ReadonlyArray<ActivityLine>,
  shown: number,
  noteId: NoteId,
): number =>
  Option.match(
    Arr.findFirstIndex(lines, (line) => line.note?.noteId === noteId),
    { onNone: () => shown, onSome: (index) => Math.max(shown, index + 1) },
  );
