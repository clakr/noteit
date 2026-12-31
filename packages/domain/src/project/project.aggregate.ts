import * as Domain from "@alchemy.run/domain";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import { attribution, checkCitation } from "../activity/provenance.ts";
import type { Citation } from "../source/citation.ts";
import { AddLabel, LabelAdded } from "../label/add-label.command.ts";
import { CreateLabel, LabelAlreadyExists, LabelCreated } from "../label/create-label.command.ts";
import { EditLabel, LabelEdited } from "../label/edit-label.command.ts";
import { LabelGroupConflict } from "../label/label-group-conflict.rejection.ts";
import { LabelNameTaken } from "../label/label-name-taken.rejection.ts";
import { LabelIsRetired } from "../label/label-is-retired.rejection.ts";
import { LabelId } from "../label/label.id.ts";
import { DefaultLabelColour, Label, labelNamed, sameGroup } from "../label/label.ts";
import { LabelsShareGroup } from "../label/labels-share-group.rejection.ts";
import { NoSuchLabel } from "../label/no-such-label.rejection.ts";
import { LabelRemoved, RemoveLabel } from "../label/remove-label.command.ts";
import { LabelRestored, RestoreLabel } from "../label/restore-label.command.ts";
import { LabelRetired, RetireLabel } from "../label/retire-label.command.ts";
import { UnknownLabel } from "../label/unknown-label.rejection.ts";
import { AddFyi, FyiAdded } from "../note/add-fyi.command.ts";
import { AddNote, NoteAdded } from "../note/add-note.command.ts";
import { AttachFiles, FilesAttached } from "../note/attach-files.command.ts";
import { AttachmentAlreadyExists } from "../note/attachment-already-exists.rejection.ts";
import type { AttachmentId } from "../note/attachment.id.ts";
import {
  AttachmentDeleted,
  DeleteAttachment,
  NoSuchAttachment,
} from "../note/delete-attachment.command.ts";
import { EditNote, NoteEdited } from "../note/edit-note.command.ts";
import { NoSuchNote } from "../note/no-such-note.rejection.ts";
import { NoSuchUpload } from "../note/no-such-upload.rejection.ts";
import {
  type Attachment,
  type AttachmentRecord,
  type AttachmentRequest,
  Note,
} from "../note/note.ts";
import type { NoteId } from "../note/note.id.ts";
import { NoteAlreadyExists } from "../note/note-already-exists.rejection.ts";
import {
  NoteAlreadyReplaced,
  NoteReplaced,
  NoteReplacesItself,
  ReplaceNote,
  ReplacementIsReplaced,
} from "../note/replace-note.command.ts";
import { NoteWouldBeEmpty, ReplaceInNote } from "../note/replace-in-note.command.ts";
import { FyiResolved, NotAnFyi, ResolveFyi } from "../note/resolve-fyi.command.ts";
import { checkUpload } from "../note/upload-rules.ts";
import {
  AddReference,
  ReferenceAdded,
  ReferenceAlreadyExists,
  ReferenceHasNoContent,
} from "../reference/add-reference.command.ts";
import { Reference } from "../reference/reference.ts";
import {
  NoSuchReference,
  ReferenceRemoved,
  RemoveReference,
} from "../reference/remove-reference.command.ts";
import { UploadedFiles } from "../uploaded-files.context.ts";
import { knownPeople } from "../people/known-people.ts";
import { PersonId } from "../people/person.id.ts";
import { AddBlocker, BlockerAdded, BlocksCycle } from "../task/add-blocker.command.ts";
import { AddFollowUpOf, FollowUpOfAdded } from "../task/add-follow-up-of.command.ts";
import { RelatesToAdded } from "../task/add-relates-to.command.ts";
import { AddToAsk, ToAskAdded } from "../task/add-to-ask.command.ts";
import { ClearToAsk, NotToAsk, ToAskCleared } from "../task/clear-to-ask.command.ts";
import { AddWaitingOn, WaitingOnAdded } from "../task/add-waiting-on.command.ts";
import {
  ClearWaitingOn,
  NotWaitingOn,
  WaitingOnCleared,
} from "../task/clear-waiting-on.command.ts";
import { CompleteTask, TaskCompleted } from "../task/complete-task.command.ts";
import { CompletionCycle, type CompletionStep } from "../task/completion-cycle.rejection.ts";
import { CreateTask, TaskAlreadyExists, TaskCreated } from "../task/create-task.command.ts";
import { EditTask, TaskDescriptionEdited, TaskRetitled } from "../task/edit-task.command.ts";
import { FollowUp } from "../task/follow-up.ts";
import { FollowUpDate } from "../task/follow-up-date.ts";
import { lateOn } from "../task/late-note.ts";
import { DefaultResolution, RecordedResolution } from "../task/resolution.ts";
import { ForceNeedsReason } from "../task/force-needs-reason.rejection.ts";
import { MoveTask, TaskMoved, TaskUnderItself } from "../task/move-task.command.ts";
import { NoSuchParentTask } from "../task/no-such-parent-task.rejection.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { DefaultScale, isScaleLevel, PriorityLevel, Untriaged } from "../task/priority-level.ts";
import { RelatedToItself } from "../task/related-to-itself.rejection.ts";
import { BlockerRemoved, NotBlockedBy, RemoveBlocker } from "../task/remove-blocker.command.ts";
import {
  FollowUpOfRemoved,
  NotFollowUpOf,
  RemoveFollowUpOf,
} from "../task/remove-follow-up-of.command.ts";
import { RelatesToRemoved } from "../task/remove-relates-to.command.ts";
import { ReplaceInDescription } from "../task/replace-in-description.command.ts";
import { ReopenTask, TaskNotCompleted, TaskReopened } from "../task/reopen-task.command.ts";
import { RequestedBySet, SetRequestedBy } from "../task/set-requested-by.command.ts";
import { SetRevisit, TaskRevisitSet } from "../task/set-revisit.command.ts";
import {
  LevelNotInScale,
  SetTaskPriority,
  TaskPrioritySet,
} from "../task/set-task-priority.command.ts";
import { StartTask, TaskNotOpen, TaskStarted } from "../task/start-task.command.ts";
import { StopTask, TaskNotInProgress, TaskStopped } from "../task/stop-task.command.ts";
import { TaskHasOpenSubtasks } from "../task/task-has-open-subtasks.rejection.ts";
import { TaskIsBlocked } from "../task/task-is-blocked.rejection.ts";
import { TaskIsCompleted } from "../task/task-is-completed.rejection.ts";
import { TaskNotInProject } from "../task/task-not-in-project.rejection.ts";
import { sameTask, TaskRef } from "../task/task-ref.ts";
import { TaskStatus } from "../task/task-status.ts";
import { TaskId } from "../task/task.id.ts";
import { sameTarget, Wait } from "../task/wait.ts";
import { replaceText } from "../text/replace-text.ts";
import type { UserId } from "../user/user.id.ts";
import { CreateProject, ProjectAlreadyExists, ProjectCreated } from "./create-project.command.ts";
import { CreateSection, SectionAlreadyExists, SectionCreated } from "./create-section.command.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { NoSuchSection } from "./no-such-section.rejection.ts";
import { ProjectId, ProjectKey, projectKey } from "./project.id.ts";
import { checkProjectAccess } from "./project-access.ts";
import { ProjectRenamed, RenameProject } from "./rename-project.command.ts";
import { RenameSection, SectionRenamed } from "./rename-section.command.ts";
import {
  ReorderSections,
  SectionOrderMismatch,
  SectionsReordered,
} from "./reorder-sections.command.ts";
import { SectionId } from "./section.id.ts";

export const Section = Schema.Struct({ sectionId: SectionId, name: Schema.NonEmptyString });

export const Task = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  description: Schema.String,
  status: TaskStatus,
  level: PriorityLevel,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
  labels: Schema.Array(LabelId).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  requestedBy: Schema.Array(PersonId),
  toAsk: Schema.Array(PersonId).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  waitingOn: Schema.Array(Wait),
  blockedBy: Schema.Array(TaskId),
  followUpOf: Schema.Array(FollowUp),
  relatesTo: Schema.Array(TaskRef),
  notes: Schema.Array(Note),
  references: Schema.Array(Reference).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  completion: Schema.NullOr(
    Schema.Struct({
      at: Schema.NullOr(Schema.DateTimeUtc),
      outcome: Schema.NullOr(Schema.NonEmptyString),
      revisitOn: Schema.NullOr(FollowUpDate).pipe(
        Schema.withDecodingDefaultKey(Effect.succeed(null)),
      ),
      resolution: RecordedResolution,
    }),
  ).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
});
export type Task = typeof Task.Type;

export const NoCompletion = {
  at: null,
  outcome: null,
  revisitOn: null,
  resolution: DefaultResolution,
} as const;

export const completionOf = (task: Task) =>
  task.status === "completed" ? (task.completion ?? NoCompletion) : null;

export const ProjectState = Schema.Union([
  Schema.TaggedStruct("Unborn", {}),
  Schema.TaggedStruct("Active", {
    name: Schema.NonEmptyString,
    sections: Schema.Array(Section),
    labels: Schema.Array(Label).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
    tasks: Schema.Array(Task),
  }),
]);
export type ProjectState = typeof ProjectState.Type;
export type Active = Extract<ProjectState, { _tag: "Active" }>;

export const activeProject = Effect.fnUntraced(function* (
  project: ProjectState,
  cmd: { readonly spaceId: UserId; readonly projectId: ProjectId; readonly source?: Citation },
) {
  yield* checkProjectAccess(cmd.spaceId);
  if (project._tag !== "Active") return yield* new NoSuchProject({ projectId: cmd.projectId });
  yield* checkCitation(cmd.source);
  return project;
});

export const findTask = (project: Active, taskId: TaskId): Task | undefined =>
  project.tasks.find((task) => task.taskId === taskId);

export const taskIn = Effect.fnUntraced(function* (project: Active, taskId: TaskId) {
  const task = findTask(project, taskId);
  if (task === undefined) return yield* new NoSuchTask({ taskId });
  return task;
});

export const changeableTask = Effect.fnUntraced(function* (project: Active, taskId: TaskId) {
  const task = yield* taskIn(project, taskId);
  if (task.status === "completed") return yield* new TaskIsCompleted({ taskId });
  return task;
});

const sectionIn = Effect.fnUntraced(function* (project: Active, sectionId: SectionId | null) {
  if (sectionId !== null && !project.sections.some((s) => s.sectionId === sectionId))
    return yield* new NoSuchSection({ sectionId });
  return sectionId;
});

const labelIn = Effect.fnUntraced(function* (project: Active, labelId: LabelId) {
  const label = project.labels.find((l) => l.labelId === labelId);
  if (label === undefined) return yield* new NoSuchLabel({ labelId });
  return label;
});

export const labelCalled = Effect.fnUntraced(function* (project: Active, name: string) {
  const label = labelNamed(project.labels, name);
  if (Option.isNone(label))
    return yield* new UnknownLabel({
      label: name,
      labels: project.labels.map(Struct.pick(["name", "description", "retired"])),
    });
  return label.value;
});

const notRetired = Effect.fnUntraced(function* (label: Label) {
  if (label.retired) return yield* new LabelIsRetired({ label: label.name });
  return label;
});

export const labelsOf = (project: Active, task: Task): ReadonlyArray<Label> =>
  task.labels.flatMap((labelId) => project.labels.filter((label) => label.labelId === labelId));

export const labelNamesOf = (project: Active, task: Task): ReadonlyArray<string> =>
  labelsOf(project, task).map((label) => label.name);

const freeLabelName = Effect.fnUntraced(function* (
  project: Active,
  labelId: LabelId,
  name: string,
) {
  const holder = labelNamed(project.labels, name);
  if (Option.isSome(holder) && holder.value.labelId !== labelId)
    return yield* new LabelNameTaken({
      name,
      takenBy: Struct.pick(holder.value, ["labelId", "name", "retired"]),
    });
  return name;
});

const freeGroup = Effect.fnUntraced(function* (
  project: Active,
  label: Label,
  group: string | null,
) {
  const regrouped = { ...label, group };
  const taskIds = project.tasks
    .filter(
      (task) =>
        task.labels.includes(label.labelId) &&
        labelsOf(project, task).some(
          (other) => other.labelId !== label.labelId && sameGroup(other, regrouped),
        ),
    )
    .map((task) => task.taskId);
  if (group !== null && taskIds.length > 0)
    return yield* new LabelGroupConflict({ labelId: label.labelId, group, taskIds });
  return group;
});

const labelsForNewTask = Effect.fnUntraced(function* (
  project: Active,
  names: ReadonlyArray<string>,
) {
  const named = yield* Effect.forEach(names, (name) =>
    Effect.flatMap(labelCalled(project, name), notRetired),
  );
  const labels = Arr.dedupeWith(named, (a, b) => a.labelId === b.labelId);
  for (const label of labels) {
    const sharing = labels.filter((other) => sameGroup(other, label));
    if (label.group !== null && sharing.length > 1)
      return yield* new LabelsShareGroup({
        group: label.group,
        labels: sharing.map(({ name }) => name),
      });
  }
  return labels;
});

const parentIn = Effect.fnUntraced(function* (project: Active, parentId: TaskId | null) {
  if (parentId !== null && findTask(project, parentId) === undefined)
    return yield* new NoSuchParentTask({ parentId });
  return parentId;
});

const taskAndAncestors = (project: Active, taskId: TaskId | null): ReadonlyArray<Task> => {
  const chain: Array<Task> = [];
  const seen = new Set<TaskId>();
  for (let nextId: TaskId | null = taskId; nextId !== null && !seen.has(nextId);) {
    seen.add(nextId);
    const found = findTask(project, nextId);
    if (found === undefined) break;
    chain.push(found);
    nextId = found.parentId;
  }
  return chain;
};

const isSelfOrAncestor = (project: Active, taskId: TaskId, candidate: TaskId): boolean =>
  taskAndAncestors(project, candidate).some((task) => task.taskId === taskId);

const reopenedTask = (task: Task): Task => ({ ...task, status: "open", completion: null });

interface AncestorsReopened {
  readonly project: Active;
  readonly ancestors: ReadonlyArray<Task>;
  readonly reopenedIds: ReadonlyArray<TaskId>;
}

const reopenAncestors = (project: Active, parentId: TaskId | null): AncestorsReopened => {
  const chain = taskAndAncestors(project, parentId);
  const reopenedIds = chain
    .filter((ancestor) => ancestor.status === "completed")
    .map((ancestor) => ancestor.taskId);
  const reopen = (task: Task): Task =>
    reopenedIds.includes(task.taskId) ? reopenedTask(task) : task;
  return {
    project: { ...project, tasks: project.tasks.map(reopen) },
    ancestors: chain.map(reopen),
    reopenedIds,
  };
};

type Attribution = Effect.Success<ReturnType<typeof attribution>>;

const reopenedAncestors = (
  project: Active,
  parentId: TaskId | null,
  viaSubtaskId: TaskId,
  attributed: Attribution,
): ReadonlyArray<TaskReopened> =>
  reopenAncestors(project, parentId).reopenedIds.map(
    (taskId) => new TaskReopened({ taskId, viaSubtaskId, ...attributed }),
  );

export const createTask = Effect.fnUntraced(function* (state: ProjectState, cmd: CreateTask) {
  const project = yield* activeProject(state, cmd);
  if (findTask(project, cmd.taskId) !== undefined)
    return yield* new TaskAlreadyExists({ taskId: cmd.taskId });
  const sectionId = yield* sectionIn(project, cmd.sectionId ?? null);
  const parentId = yield* parentIn(project, cmd.parentId ?? null);
  const labels = yield* labelsForNewTask(project, cmd.labels ?? []);
  const attributed = yield* attribution(cmd);
  return [
    new TaskCreated({
      taskId: cmd.taskId,
      title: cmd.title,
      description: cmd.description ?? "",
      sectionId,
      parentId,
      ...attributed,
    }),
    ...labels.map(
      ({ labelId, name }) => new LabelAdded({ taskId: cmd.taskId, labelId, name, ...attributed }),
    ),
    ...reopenedAncestors(project, parentId, cmd.taskId, attributed),
  ];
});

const otherTaskIn = Effect.fnUntraced(function* (
  project: Active,
  cmd: { readonly projectId: ProjectId; readonly taskId: TaskId },
  otherId: TaskId,
) {
  if (otherId === cmd.taskId) return yield* new RelatedToItself({ taskId: otherId });
  const other = findTask(project, otherId);
  if (other === undefined)
    return yield* new TaskNotInProject({ taskId: otherId, projectId: cmd.projectId });
  return other;
});

interface Needed {
  readonly taskId: TaskId;
  readonly needs: CompletionStep["needs"];
}

type NeededBy = (project: Active, taskId: TaskId) => ReadonlyArray<Needed>;

const blockersOf: NeededBy = (project, taskId) =>
  (findTask(project, taskId)?.blockedBy ?? []).map((id) => ({ taskId: id, needs: "blocker" }));

const blockersAndSubtasksOf: NeededBy = (project, taskId) => [
  ...blockersOf(project, taskId),
  ...project.tasks
    .filter((task) => task.parentId === taskId)
    .map((task): Needed => ({ taskId: task.taskId, needs: "subtask" })),
];

const completionPath = (
  project: Active,
  from: TaskId,
  to: TaskId,
  neededBy: NeededBy,
): Option.Option<ReadonlyArray<CompletionStep>> => {
  const seen = new Set<TaskId>();
  const walk = (at: TaskId): Option.Option<ReadonlyArray<CompletionStep>> => {
    if (at === to) return Option.some([]);
    if (seen.has(at)) return Option.none();
    seen.add(at);
    return Arr.findFirst(neededBy(project, at), (next) =>
      Option.map(walk(next.taskId), (rest) => [{ taskId: at, needs: next.needs }, ...rest]),
    );
  };
  return walk(from);
};

export const openBlockers = (project: Active, task: Task): ReadonlyArray<Task> =>
  task.blockedBy.flatMap((id) => {
    const blocker = findTask(project, id);
    return blocker !== undefined && blocker.status !== "completed" ? [blocker] : [];
  });

export const openSubtasks = (project: Active, taskId: TaskId): ReadonlyArray<TaskId> =>
  project.tasks
    .filter(
      (task) =>
        task.status !== "completed" &&
        task.parentId !== null &&
        isSelfOrAncestor(project, taskId, task.parentId),
    )
    .map((task) => task.taskId);

interface Override {
  readonly force?: boolean;
  readonly reason?: string;
}

interface OpenWork {
  readonly blockers: ReadonlyArray<TaskId>;
  readonly subtasks: ReadonlyArray<TaskId>;
}

const forcedOverride = Effect.fnUntraced(function* (
  taskId: TaskId,
  override: Override,
  { blockers, subtasks }: OpenWork,
) {
  const openWork = {
    taskId,
    openBlockers: blockers,
    ...(subtasks.length === 0 ? {} : { openSubtasks: subtasks }),
  };
  if (blockers.length > 0 && override.force !== true) return yield* new TaskIsBlocked(openWork);
  if (blockers.length === 0 && subtasks.length === 0) return {};
  if (override.reason === undefined) return yield* new ForceNeedsReason(openWork);
  return {
    ...(blockers.length === 0 ? {} : { overrodeBlockers: blockers }),
    ...(subtasks.length === 0 ? {} : { overrodeOpenSubtasks: subtasks }),
  };
});

const openBlockerIds = (project: Active, task: Task): ReadonlyArray<TaskId> =>
  openBlockers(project, task).map((blocker) => blocker.taskId);

const pastBlockers = (project: Active, task: Task, override: Override) =>
  forcedOverride(task.taskId, override, { blockers: openBlockerIds(project, task), subtasks: [] });

const pastBlockersAndSubtasks = Effect.fnUntraced(function* (
  project: Active,
  task: Task,
  override: Override,
) {
  const blockers = openBlockerIds(project, task);
  const subtasks = openSubtasks(project, task.taskId);
  if (blockers.length === 0 && subtasks.length > 0 && override.force !== true)
    return yield* new TaskHasOpenSubtasks({ taskId: task.taskId, openSubtasks: subtasks });
  return yield* forcedOverride(task.taskId, override, { blockers, subtasks });
});

type PastBlockers<E> = (
  project: Active,
  task: Task,
) => Effect.Effect<{ readonly overrodeBlockers?: ReadonlyArray<TaskId> }, E>;

const forced =
  (override: Override): PastBlockers<TaskIsBlocked | ForceNeedsReason> =>
  (project, task) =>
    pastBlockers(project, task, override);

const skipBlockerCheck: PastBlockers<never> = () => Effect.succeed({});

const tasksToStart = (reopened: AncestorsReopened, task: Task): ReadonlyArray<Task> => [
  task,
  ...reopened.ancestors.filter((ancestor) => ancestor.status === "open"),
];

const startWithAncestors = Effect.fnUntraced(function* <E>(
  reopened: AncestorsReopened,
  task: Task,
  past: PastBlockers<E>,
  attributed: Attribution,
) {
  const starting = tasksToStart(reopened, task).map((t) => t.taskId);
  const events: Array<TaskStarted | TaskReopened> = [];
  for (const t of [task, ...reopened.ancestors]) {
    const via = t.taskId === task.taskId ? {} : { viaSubtaskId: task.taskId };
    if (reopened.reopenedIds.includes(t.taskId))
      events.push(new TaskReopened({ taskId: t.taskId, ...via, ...attributed }));
    if (starting.includes(t.taskId))
      events.push(
        new TaskStarted({
          taskId: t.taskId,
          ...via,
          ...(yield* past(reopened.project, t)),
          ...attributed,
        }),
      );
  }
  return events;
});

export interface TaskInProject {
  readonly project: Active;
  readonly task: Task;
}

export const taskInProject = Effect.fnUntraced(function* (
  project: ProjectState,
  taskId: TaskId,
): Effect.fn.Return<TaskInProject, NoSuchTask> {
  if (project._tag !== "Active") return yield* new NoSuchTask({ taskId });
  return { project, task: yield* taskIn(project, taskId) };
});

export const startedOnRead = Effect.fnUntraced(function* (
  { project, task }: TaskInProject,
  attributed: Attribution,
) {
  if (task.status !== "open") return [];
  const reopened = reopenAncestors(project, task.parentId);
  const blocked = tasksToStart(reopened, task).some(
    (starting) => openBlockers(reopened.project, starting).length > 0,
  );
  if (blocked) return [];
  return yield* startWithAncestors(reopened, task, skipBlockerCheck, attributed);
});

const noteIn = Effect.fnUntraced(function* (task: Task, noteId: NoteId) {
  const note = task.notes.find((n) => n.noteId === noteId);
  if (note === undefined) return yield* new NoSuchNote({ taskId: task.taskId, noteId });
  return note;
});

export const attachmentInUse = (project: Active, attachmentId: AttachmentId): boolean =>
  project.tasks.some(
    (task) =>
      task.notes.some((note) => note.attachments.some((a) => a.attachmentId === attachmentId)) ||
      task.references.some((reference) =>
        reference.files.some((file) => file.attachmentId === attachmentId),
      ),
  );

const uploadsToAttach = Effect.fnUntraced(function* (
  project: Active,
  alreadyAttached: ReadonlyArray<AttachmentRecord>,
  requests: ReadonlyArray<AttachmentRequest>,
) {
  const uploaded = yield* UploadedFiles;
  const attachments: Array<Attachment> = [];
  for (const { attachmentId, fileName } of requests) {
    if (attachments.some((a) => a.attachmentId === attachmentId)) continue;
    if (alreadyAttached.some((a) => a.attachmentId === attachmentId && !a.deleted)) continue;
    if (attachmentInUse(project, attachmentId))
      return yield* new AttachmentAlreadyExists({ attachmentId });
    const file = uploaded.find((f) => f.attachmentId === attachmentId);
    if (file === undefined) return yield* new NoSuchUpload({ attachmentId });
    yield* checkUpload(file);
    attachments.push({ attachmentId, fileName, contentType: file.contentType, size: file.size });
  }
  return attachments;
});

const withNote = (taskId: TaskId, noteId: NoteId, change: (note: Note) => Note) =>
  withTask(taskId, (t) => ({
    ...t,
    notes: t.notes.map((note) => (note.noteId === noteId ? change(note) : note)),
  }));

const sameMembers = <A>(a: ReadonlyArray<A>, b: ReadonlyArray<A>): boolean =>
  a.length === b.length && new Set(a).size === a.length && a.every((id) => b.includes(id));

const withLabel =
  (labelId: LabelId, change: (label: Label) => Label) =>
  (project: ProjectState): ProjectState => {
    if (project._tag !== "Active") return project;
    return {
      ...project,
      labels: project.labels.map((label) => (label.labelId === labelId ? change(label) : label)),
    };
  };

const withTask =
  (taskId: TaskId, change: (task: Task) => Task) =>
  (project: ProjectState): ProjectState => {
    if (project._tag !== "Active") return project;
    return {
      ...project,
      tasks: project.tasks.map((task) => (task.taskId === taskId ? change(task) : task)),
    };
  };

const parentReady = (state: ProjectState, taskId: TaskId) =>
  state._tag !== "Active"
    ? Option.none()
    : Option.fromNullishOr(findTask(state, taskId)?.parentId).pipe(
        Option.flatMap((parentId) => Option.fromNullishOr(findTask(state, parentId))),
        Option.filter(
          (parent) =>
            parent.status !== "completed" &&
            Arr.isReadonlyArrayEmpty(openSubtasks(state, parent.taskId)),
        ),
        Option.map((parent) => ({ taskId: parent.taskId, title: parent.title })),
      );

export class Project extends Domain.Aggregate("Project", {
  id: ProjectKey,
  state: ProjectState,
  initial: { _tag: "Unborn" },
  commands: [
    CreateProject,
    RenameProject,
    CreateSection,
    RenameSection,
    ReorderSections,
    CreateLabel,
    EditLabel,
    RetireLabel,
    RestoreLabel,
    AddLabel,
    RemoveLabel,
    EditTask,
    ReplaceInDescription,
    MoveTask,
    StartTask,
    StopTask,
    CompleteTask,
    ReopenTask,
    SetRevisit,
    SetTaskPriority,
    SetRequestedBy,
    AddWaitingOn,
    ClearWaitingOn,
    AddToAsk,
    ClearToAsk,
    AddBlocker,
    RemoveBlocker,
    AddFollowUpOf,
    RemoveFollowUpOf,
    AddNote,
    AddFyi,
    EditNote,
    ReplaceInNote,
    ReplaceNote,
    AttachFiles,
    DeleteAttachment,
    ResolveFyi,
    AddReference,
    RemoveReference,
  ],
  events: [TaskCreated, RelatesToAdded, RelatesToRemoved],
  keyOf: (cmd) => projectKey(cmd.spaceId, cmd.projectId),
  decide: {
    CreateProject: Effect.fn(function* (project, cmd) {
      yield* checkProjectAccess(cmd.spaceId);
      if (project._tag !== "Unborn")
        return yield* new ProjectAlreadyExists({ projectId: cmd.projectId });
      return [new ProjectCreated({ name: cmd.name, ...(yield* attribution(cmd)) })];
    }),
    RenameProject: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      if (project.name === cmd.name) return [];
      return [new ProjectRenamed({ name: cmd.name, ...(yield* attribution(cmd)) })];
    }),
    CreateSection: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      if (project.sections.some((s) => s.sectionId === cmd.sectionId))
        return yield* new SectionAlreadyExists({ sectionId: cmd.sectionId });
      return [
        new SectionCreated({
          sectionId: cmd.sectionId,
          name: cmd.name,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    RenameSection: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const section = project.sections.find((s) => s.sectionId === cmd.sectionId);
      if (section === undefined) return yield* new NoSuchSection({ sectionId: cmd.sectionId });
      if (section.name === cmd.name) return [];
      return [
        new SectionRenamed({
          sectionId: cmd.sectionId,
          name: cmd.name,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    ReorderSections: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const current = project.sections.map((s) => s.sectionId);
      if (!sameMembers(cmd.sectionIds, current))
        return yield* new SectionOrderMismatch({ sectionIds: current });
      return [new SectionsReordered({ sectionIds: cmd.sectionIds, ...(yield* attribution(cmd)) })];
    }),
    CreateLabel: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      if (project.labels.some((label) => label.labelId === cmd.labelId))
        return yield* new LabelAlreadyExists({ labelId: cmd.labelId });
      return [
        new LabelCreated({
          labelId: cmd.labelId,
          name: yield* freeLabelName(project, cmd.labelId, cmd.name),
          description: cmd.description,
          colour: cmd.colour ?? DefaultLabelColour,
          group: cmd.group ?? null,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    EditLabel: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const label = yield* labelIn(project, cmd.labelId);
      const changes = {
        ...(cmd.name === undefined || cmd.name === label.name
          ? {}
          : { name: yield* freeLabelName(project, cmd.labelId, cmd.name) }),
        ...(cmd.description === undefined || cmd.description === label.description
          ? {}
          : { description: cmd.description }),
        ...(cmd.colour === undefined || cmd.colour === label.colour ? {} : { colour: cmd.colour }),
        ...(cmd.group === undefined || cmd.group === label.group
          ? {}
          : { group: yield* freeGroup(project, label, cmd.group) }),
      };
      if (Arr.isReadonlyArrayEmpty(Struct.keys(changes))) return [];
      return [new LabelEdited({ labelId: cmd.labelId, ...changes, ...(yield* attribution(cmd)) })];
    }),
    RetireLabel: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const label = yield* labelIn(project, cmd.labelId);
      if (label.retired) return [];
      return [new LabelRetired({ labelId: cmd.labelId, ...(yield* attribution(cmd)) })];
    }),
    RestoreLabel: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const label = yield* labelIn(project, cmd.labelId);
      if (!label.retired) return [];
      return [new LabelRestored({ labelId: cmd.labelId, ...(yield* attribution(cmd)) })];
    }),
    AddLabel: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const label = yield* labelCalled(project, cmd.label);
      if (task.labels.includes(label.labelId)) return [];
      const { labelId, name } = yield* notRetired(label);
      const replaced = labelsOf(project, task).find((other) => sameGroup(other, label));
      return [
        new LabelAdded({
          taskId: cmd.taskId,
          labelId,
          name,
          ...(replaced === undefined
            ? {}
            : { replaced: Struct.pick(replaced, ["labelId", "name"]) }),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    RemoveLabel: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const { labelId, name } = yield* labelCalled(project, cmd.label);
      if (!task.labels.includes(labelId)) return [];
      return [
        new LabelRemoved({
          taskId: cmd.taskId,
          labelId,
          name,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    EditTask: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const by = yield* attribution(cmd);
      return [
        ...(cmd.title === undefined || cmd.title === task.title
          ? []
          : [new TaskRetitled({ taskId: cmd.taskId, title: cmd.title, ...by })]),
        ...(cmd.description === undefined || cmd.description === task.description
          ? []
          : [
              new TaskDescriptionEdited({
                taskId: cmd.taskId,
                description: cmd.description,
                previousDescription: task.description,
                ...by,
              }),
            ]),
      ];
    }),
    ReplaceInDescription: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const description = yield* replaceText(task.description, cmd);
      if (description === task.description) return [];
      return [
        new TaskDescriptionEdited({
          taskId: cmd.taskId,
          description,
          previousDescription: task.description,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    MoveTask: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const sectionId = yield* sectionIn(
        project,
        cmd.sectionId === undefined ? task.sectionId : cmd.sectionId,
      );
      const parentId = yield* parentIn(
        project,
        cmd.parentId === undefined ? task.parentId : cmd.parentId,
      );
      if (parentId !== null && isSelfOrAncestor(project, cmd.taskId, parentId))
        return yield* new TaskUnderItself({ taskId: cmd.taskId, parentId });
      if (sectionId === task.sectionId && parentId === task.parentId) return [];
      if (parentId !== null && parentId !== task.parentId) {
        const mixedPath = completionPath(project, cmd.taskId, parentId, blockersAndSubtasksOf);
        if (Option.isSome(mixedPath))
          return yield* new CompletionCycle({
            taskId: cmd.taskId,
            cycle: [...mixedPath.value, { taskId: parentId, needs: "subtask" }],
          });
      }
      const attributed = yield* attribution(cmd);
      return [
        new TaskMoved({ taskId: cmd.taskId, sectionId, parentId, ...attributed }),
        ...reopenedAncestors(project, parentId, cmd.taskId, attributed),
      ];
    }),
    StartTask: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      if (task.status !== "open")
        return yield* new TaskNotOpen({ taskId: cmd.taskId, status: task.status });
      const attributed = yield* attribution(cmd);
      const reopened = reopenAncestors(project, task.parentId);
      return yield* startWithAncestors(reopened, task, forced(cmd), attributed);
    }),
    StopTask: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      if (task.status !== "in progress")
        return yield* new TaskNotInProgress({ taskId: cmd.taskId, status: task.status });
      return [new TaskStopped({ taskId: cmd.taskId, ...(yield* attribution(cmd)) })];
    }),
    CompleteTask: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const override = yield* pastBlockersAndSubtasks(project, task, cmd);
      const attributed = yield* attribution(cmd);
      return [
        ...task.waitingOn.map(
          (wait) => new WaitingOnCleared({ taskId: cmd.taskId, on: wait.on, ...attributed }),
        ),
        ...task.toAsk.map(
          (personId) => new ToAskCleared({ taskId: cmd.taskId, personId, ...attributed }),
        ),
        new TaskCompleted({
          taskId: cmd.taskId,
          completedAt: yield* DateTime.now,
          resolution: cmd.resolution ?? DefaultResolution,
          ...(cmd.outcome === undefined ? {} : { outcome: cmd.outcome }),
          ...(cmd.revisitOn === undefined ? {} : { revisitOn: cmd.revisitOn }),
          ...override,
          ...attributed,
        }),
      ];
    }),
    ReopenTask: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (task.status !== "completed")
        return yield* new TaskNotCompleted({ taskId: cmd.taskId, status: task.status });
      const attributed = yield* attribution(cmd);
      return [
        new TaskReopened({ taskId: cmd.taskId, ...attributed }),
        ...reopenedAncestors(project, task.parentId, task.taskId, attributed),
      ];
    }),
    SetRevisit: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (task.status !== "completed")
        return yield* new TaskNotCompleted({ taskId: cmd.taskId, status: task.status });
      if ((task.completion?.revisitOn ?? null) === cmd.revisitOn) return [];
      return [
        new TaskRevisitSet({
          taskId: cmd.taskId,
          revisitOn: cmd.revisitOn,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    SetTaskPriority: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      if (!isScaleLevel(cmd.level))
        return yield* new LevelNotInScale({ level: cmd.level, scale: DefaultScale });
      if (task.level === cmd.level) return [];
      return [
        new TaskPrioritySet({ taskId: cmd.taskId, level: cmd.level, ...(yield* attribution(cmd)) }),
      ];
    }),
    SetRequestedBy: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const requestedBy = yield* knownPeople(cmd.requestedBy);
      if (sameMembers(requestedBy, task.requestedBy)) return [];
      return [
        new RequestedBySet({ taskId: cmd.taskId, requestedBy, ...(yield* attribution(cmd)) }),
      ];
    }),
    AddToAsk: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      yield* knownPeople([cmd.personId]);
      if (task.toAsk.includes(cmd.personId)) return [];
      return [
        new ToAskAdded({
          taskId: cmd.taskId,
          personId: cmd.personId,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    ClearToAsk: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (!task.toAsk.includes(cmd.personId))
        return yield* new NotToAsk({
          taskId: cmd.taskId,
          personId: cmd.personId,
          toAsk: task.toAsk,
        });
      return [
        new ToAskCleared({
          taskId: cmd.taskId,
          personId: cmd.personId,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    AddWaitingOn: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      if (cmd.on._tag === "Person") yield* knownPeople([cmd.on.personId]);
      const followUpOn = cmd.followUpOn ?? null;
      const existing = task.waitingOn.find((wait) => sameTarget(wait.on, cmd.on));
      const asked =
        cmd.on._tag === "Person" && task.toAsk.includes(cmd.on.personId) ? [cmd.on.personId] : [];
      const unchanged = existing !== undefined && existing.followUpOn === followUpOn;
      if (unchanged && Arr.isReadonlyArrayEmpty(asked)) return [];
      const attributed = yield* attribution(cmd);
      return [
        ...asked.map(
          (personId) => new ToAskCleared({ taskId: cmd.taskId, personId, ...attributed }),
        ),
        ...(unchanged
          ? []
          : [new WaitingOnAdded({ taskId: cmd.taskId, on: cmd.on, followUpOn, ...attributed })]),
      ];
    }),
    ClearWaitingOn: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (!task.waitingOn.some((wait) => sameTarget(wait.on, cmd.on)))
        return yield* new NotWaitingOn({
          taskId: cmd.taskId,
          on: cmd.on,
          waitingOn: task.waitingOn,
        });
      return [
        new WaitingOnCleared({
          taskId: cmd.taskId,
          on: cmd.on,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    AddBlocker: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const blocker = yield* otherTaskIn(project, cmd, cmd.blockerId);
      if (task.blockedBy.includes(cmd.blockerId)) return [];
      const blockersPath = completionPath(project, cmd.blockerId, cmd.taskId, blockersOf);
      if (Option.isSome(blockersPath))
        return yield* new BlocksCycle({
          taskId: cmd.taskId,
          blockerId: cmd.blockerId,
          cycle: [cmd.taskId, ...blockersPath.value.map((step) => step.taskId).toReversed()],
        });
      const mixedPath = completionPath(project, cmd.blockerId, cmd.taskId, blockersAndSubtasksOf);
      if (Option.isSome(mixedPath))
        return yield* new CompletionCycle({
          taskId: cmd.taskId,
          cycle: [{ taskId: cmd.taskId, needs: "blocker" }, ...mixedPath.value],
        });
      return [
        new BlockerAdded({
          taskId: cmd.taskId,
          blockerId: cmd.blockerId,
          ...lateOn(blocker),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    RemoveBlocker: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      if (!task.blockedBy.includes(cmd.blockerId))
        return yield* new NotBlockedBy({
          taskId: cmd.taskId,
          blockerId: cmd.blockerId,
          blockedBy: task.blockedBy,
        });
      return [
        new BlockerRemoved({
          taskId: cmd.taskId,
          blockerId: cmd.blockerId,
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    AddFollowUpOf: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      const of = yield* otherTaskIn(project, cmd, cmd.of);
      if (task.followUpOf.some((f) => f.taskId === cmd.of && f.kind === cmd.kind)) return [];
      return [
        new FollowUpOfAdded({
          taskId: cmd.taskId,
          of: cmd.of,
          kind: cmd.kind,
          ...lateOn(of),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    RemoveFollowUpOf: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* changeableTask(project, cmd.taskId);
      if (!task.followUpOf.some((f) => f.taskId === cmd.of))
        return yield* new NotFollowUpOf({
          taskId: cmd.taskId,
          of: cmd.of,
          followUpOf: task.followUpOf,
        });
      return [
        new FollowUpOfRemoved({ taskId: cmd.taskId, of: cmd.of, ...(yield* attribution(cmd)) }),
      ];
    }),
    AddNote: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (task.notes.some((n) => n.noteId === cmd.noteId))
        return yield* new NoteAlreadyExists({ noteId: cmd.noteId });
      const attachments = yield* uploadsToAttach(project, [], cmd.attachments ?? []);
      const on = { taskId: cmd.taskId, noteId: cmd.noteId, ...lateOn(task) };
      const by = yield* attribution(cmd);
      return [
        new NoteAdded({ ...on, body: cmd.body, ...by }),
        ...(attachments.length === 0 ? [] : [new FilesAttached({ ...on, attachments, ...by })]),
      ];
    }),
    AddFyi: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (task.notes.some((n) => n.noteId === cmd.noteId))
        return yield* new NoteAlreadyExists({ noteId: cmd.noteId });
      return [
        new FyiAdded({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          body: cmd.body,
          to: yield* knownPeople(cmd.to),
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    EditNote: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const note = yield* noteIn(task, cmd.noteId);
      if (note.body === cmd.body) return [];
      return [
        new NoteEdited({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          body: cmd.body,
          previousBody: note.body,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    ReplaceInNote: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const note = yield* noteIn(task, cmd.noteId);
      const body = yield* replaceText(note.body, cmd);
      if (body === "")
        return yield* new NoteWouldBeEmpty({ taskId: cmd.taskId, noteId: cmd.noteId });
      if (body === note.body) return [];
      return [
        new NoteEdited({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          body,
          previousBody: note.body,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    ReplaceNote: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const note = yield* noteIn(task, cmd.noteId);
      const replacement = yield* noteIn(task, cmd.replacedBy);
      if (note.noteId === replacement.noteId)
        return yield* new NoteReplacesItself({ taskId: cmd.taskId, noteId: cmd.noteId });
      if (note.replacedBy === cmd.replacedBy) return [];
      if (note.replacedBy !== null)
        return yield* new NoteAlreadyReplaced({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          replacedBy: note.replacedBy,
        });
      if (replacement.replacedBy !== null)
        return yield* new ReplacementIsReplaced({
          taskId: cmd.taskId,
          noteId: cmd.replacedBy,
          replacedBy: replacement.replacedBy,
        });
      return [
        new NoteReplaced({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          replacedBy: cmd.replacedBy,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    AttachFiles: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const note = yield* noteIn(task, cmd.noteId);
      const attachments = yield* uploadsToAttach(project, note.attachments, cmd.attachments);
      if (attachments.length === 0) return [];
      return [
        new FilesAttached({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          attachments,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    DeleteAttachment: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const note = yield* noteIn(task, cmd.noteId);
      const attachment = note.attachments.find((a) => a.attachmentId === cmd.attachmentId);
      if (attachment === undefined)
        return yield* new NoSuchAttachment({
          noteId: cmd.noteId,
          attachmentId: cmd.attachmentId,
          attachments: note.attachments.map((a) => a.attachmentId),
        });
      if (attachment.deleted) return [];
      return [
        new AttachmentDeleted({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          attachmentId: cmd.attachmentId,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    AddReference: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      if (task.references.some((r) => r.referenceId === cmd.referenceId))
        return yield* new ReferenceAlreadyExists({ referenceId: cmd.referenceId });
      if (cmd.url === undefined && cmd.body === undefined && (cmd.files ?? []).length === 0)
        return yield* new ReferenceHasNoContent({ referenceId: cmd.referenceId });
      const files = yield* uploadsToAttach(project, [], cmd.files ?? []);
      return [
        new ReferenceAdded({
          taskId: cmd.taskId,
          referenceId: cmd.referenceId,
          title: cmd.title,
          ...(cmd.url === undefined ? {} : { url: cmd.url }),
          ...(cmd.body === undefined ? {} : { body: cmd.body }),
          files,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    RemoveReference: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const reference = task.references.find((r) => r.referenceId === cmd.referenceId);
      if (reference === undefined)
        return yield* new NoSuchReference({
          taskId: cmd.taskId,
          referenceId: cmd.referenceId,
          references: task.references.map((r) => r.referenceId),
        });
      if (reference.removed) return [];
      return [
        new ReferenceRemoved({
          taskId: cmd.taskId,
          referenceId: cmd.referenceId,
          attachmentIds: reference.files.map((file) => file.attachmentId),
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
    ResolveFyi: Effect.fn(function* (state, cmd) {
      const project = yield* activeProject(state, cmd);
      const task = yield* taskIn(project, cmd.taskId);
      const note = yield* noteIn(task, cmd.noteId);
      if (note.fyi === null) return yield* new NotAnFyi({ noteId: cmd.noteId });
      if (note.fyi.status === "resolved") return [];
      return [
        new FyiResolved({
          taskId: cmd.taskId,
          noteId: cmd.noteId,
          ...lateOn(task),
          ...(yield* attribution(cmd)),
        }),
      ];
    }),
  },
  evolve: {
    ProjectCreated: (_, e) => ({
      _tag: "Active" as const,
      name: e.name,
      sections: [],
      labels: [],
      tasks: [],
    }),
    ProjectRenamed: (s, e) => (s._tag === "Active" ? { ...s, name: e.name } : s),
    SectionCreated: (s, e) =>
      s._tag === "Active"
        ? { ...s, sections: [...s.sections, { sectionId: e.sectionId, name: e.name }] }
        : s,
    SectionRenamed: (s, e) =>
      s._tag === "Active"
        ? {
            ...s,
            sections: s.sections.map((section) =>
              section.sectionId === e.sectionId ? { ...section, name: e.name } : section,
            ),
          }
        : s,
    SectionsReordered: (s, e) =>
      s._tag === "Active"
        ? {
            ...s,
            sections: e.sectionIds.flatMap((id) =>
              s.sections.filter((section) => section.sectionId === id),
            ),
          }
        : s,
    LabelCreated: (s, e) =>
      s._tag === "Active"
        ? {
            ...s,
            labels: [
              ...s.labels,
              {
                labelId: e.labelId,
                name: e.name,
                description: e.description,
                colour: e.colour,
                group: e.group,
                retired: false,
              },
            ],
          }
        : s,
    LabelEdited: (s, e) =>
      withLabel(e.labelId, (label) => ({
        ...label,
        name: e.name ?? label.name,
        description: e.description ?? label.description,
        colour: e.colour ?? label.colour,
        group: e.group === undefined ? label.group : e.group,
      }))(s),
    LabelRetired: (s, e) => withLabel(e.labelId, (label) => ({ ...label, retired: true }))(s),
    LabelRestored: (s, e) => withLabel(e.labelId, (label) => ({ ...label, retired: false }))(s),
    TaskCreated: (s, e) =>
      s._tag === "Active"
        ? {
            ...s,
            tasks: [
              ...s.tasks,
              {
                taskId: e.taskId,
                title: e.title,
                description: e.description,
                status: "open" as const,
                level: Untriaged,
                sectionId: e.sectionId,
                parentId: e.parentId,
                labels: [],
                requestedBy: [],
                toAsk: [],
                waitingOn: [],
                blockedBy: [],
                followUpOf: [],
                relatesTo: [],
                notes: [],
                references: [],
                completion: null,
              },
            ],
          }
        : s,
    LabelAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        labels: [...t.labels.filter((id) => id !== e.replaced?.labelId), e.labelId],
      }))(s),
    LabelRemoved: (s, e) =>
      withTask(e.taskId, (t) => ({ ...t, labels: t.labels.filter((id) => id !== e.labelId) }))(s),
    TaskRetitled: (s, e) => withTask(e.taskId, (t) => ({ ...t, title: e.title }))(s),
    TaskDescriptionEdited: (s, e) =>
      withTask(e.taskId, (t) => ({ ...t, description: e.description }))(s),
    TaskMoved: (s, e) =>
      withTask(e.taskId, (t) => ({ ...t, sectionId: e.sectionId, parentId: e.parentId }))(s),
    TaskStarted: (s, e) => withTask(e.taskId, (t) => ({ ...t, status: "in progress" }))(s),
    TaskStopped: (s, e) => withTask(e.taskId, (t) => ({ ...t, status: "open" }))(s),
    TaskCompleted: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        status: "completed",
        completion: {
          at: e.completedAt ?? null,
          outcome: e.outcome ?? null,
          revisitOn: e.revisitOn ?? null,
          resolution: e.resolution,
        },
      }))(s),
    TaskReopened: (s, e) => withTask(e.taskId, reopenedTask)(s),
    TaskRevisitSet: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        completion: { ...(t.completion ?? NoCompletion), revisitOn: e.revisitOn },
      }))(s),
    TaskPrioritySet: (s, e) => withTask(e.taskId, (t) => ({ ...t, level: e.level }))(s),
    RequestedBySet: (s, e) => withTask(e.taskId, (t) => ({ ...t, requestedBy: e.requestedBy }))(s),
    ToAskAdded: (s, e) => withTask(e.taskId, (t) => ({ ...t, toAsk: [...t.toAsk, e.personId] }))(s),
    ToAskCleared: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        toAsk: t.toAsk.filter((personId) => personId !== e.personId),
      }))(s),
    WaitingOnAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        waitingOn: t.waitingOn.some((wait) => sameTarget(wait.on, e.on))
          ? t.waitingOn.map((wait) =>
              sameTarget(wait.on, e.on) ? { on: e.on, followUpOn: e.followUpOn } : wait,
            )
          : [...t.waitingOn, { on: e.on, followUpOn: e.followUpOn }],
      }))(s),
    WaitingOnCleared: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        waitingOn: t.waitingOn.filter((wait) => !sameTarget(wait.on, e.on)),
      }))(s),
    BlockerAdded: (s, e) =>
      withTask(e.taskId, (t) => ({ ...t, blockedBy: [...t.blockedBy, e.blockerId] }))(s),
    BlockerRemoved: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        blockedBy: t.blockedBy.filter((id) => id !== e.blockerId),
      }))(s),
    FollowUpOfAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        followUpOf: t.followUpOf.some((f) => f.taskId === e.of)
          ? t.followUpOf.map((f) => (f.taskId === e.of ? { taskId: e.of, kind: e.kind } : f))
          : [...t.followUpOf, { taskId: e.of, kind: e.kind }],
      }))(s),
    FollowUpOfRemoved: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        followUpOf: t.followUpOf.filter((f) => f.taskId !== e.of),
      }))(s),
    RelatesToAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        relatesTo: t.relatesTo.some((r) => sameTask(r, e.related))
          ? t.relatesTo
          : [...t.relatesTo, e.related],
      }))(s),
    RelatesToRemoved: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        relatesTo: t.relatesTo.filter((r) => !sameTask(r, e.related)),
      }))(s),
    NoteAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        notes: [
          ...t.notes,
          {
            noteId: e.noteId,
            body: e.body,
            late: e.late === true,
            attachments: [],
            fyi: null,
            replacedBy: null,
          },
        ],
      }))(s),
    FyiAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        notes: [
          ...t.notes,
          {
            noteId: e.noteId,
            body: e.body,
            late: e.late === true,
            attachments: [],
            fyi: { to: e.to, status: "open" as const },
            replacedBy: null,
          },
        ],
      }))(s),
    NoteEdited: (s, e) => withNote(e.taskId, e.noteId, (n) => ({ ...n, body: e.body }))(s),
    NoteReplaced: (s, e) =>
      withNote(e.taskId, e.noteId, (n) => ({ ...n, replacedBy: e.replacedBy }))(s),
    FilesAttached: (s, e) =>
      withNote(e.taskId, e.noteId, (n) => ({
        ...n,
        attachments: [
          ...n.attachments,
          ...e.attachments.map((attachment) => ({ ...attachment, deleted: false })),
        ],
      }))(s),
    AttachmentDeleted: (s, e) =>
      withNote(e.taskId, e.noteId, (n) => ({
        ...n,
        attachments: n.attachments.map((a) =>
          a.attachmentId === e.attachmentId ? { ...a, deleted: true } : a,
        ),
      }))(s),
    ReferenceAdded: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        references: [
          ...t.references,
          {
            referenceId: e.referenceId,
            title: e.title,
            url: e.url ?? null,
            body: e.body ?? null,
            files: e.files.map((file) => ({ ...file, deleted: false })),
            late: e.late === true,
            removed: false,
          },
        ],
      }))(s),
    ReferenceRemoved: (s, e) =>
      withTask(e.taskId, (t) => ({
        ...t,
        references: t.references.map((r) =>
          r.referenceId === e.referenceId
            ? {
                ...r,
                removed: true,
                files: r.files.map((file) => ({ ...file, deleted: true })),
              }
            : r,
        ),
      }))(s),
    FyiResolved: (s, e) =>
      withNote(e.taskId, e.noteId, (n) => ({
        ...n,
        fyi: n.fyi === null ? null : { ...n.fyi, status: "resolved" as const },
      }))(s),
  },
  reply: {
    AddLabel: (_, events) => ({
      replaced: Arr.findFirst(events, (event) => event._tag === "LabelAdded").pipe(
        Option.flatMapNullishOr((event) => event.replaced?.name),
        Option.getOrNull,
      ),
    }),
    CompleteTask: (state, events) => ({
      parentReady: Arr.findFirst(events, (event) => event._tag === "TaskCompleted").pipe(
        Option.flatMap((event) => parentReady(state, event.taskId)),
        Option.getOrNull,
      ),
    }),
  },
}) {}
