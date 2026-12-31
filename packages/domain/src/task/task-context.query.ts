import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import {
  activityPage,
  DefaultActivityPageSize,
  ShownActivityEntry,
} from "../activity/task-activity-log.query.ts";
import { TaskActivity, taskActivityKey } from "../activity/task-activity.view.ts";
import { Label, LabelName } from "../label/label.ts";
import { ShownNote, showNotes } from "../note/shown-note.ts";
import { PersonId } from "../people/person.id.ts";
import { Reference } from "../reference/reference.ts";
import {
  type Active,
  completionOf,
  findTask,
  labelNamesOf,
  labelsOf,
  openBlockers,
  Project,
  type Task,
} from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { SectionId } from "../project/section.id.ts";
import { Session } from "../session.middleware.ts";
import { ProjectRead, ProjectReads, readsForTask } from "../source/project-reads.view.ts";
import { SourceList } from "../source/source-list.view.ts";
import { toolDescription } from "../tool-description.ts";
import { FollowUpKind } from "./follow-up.ts";
import { taskReader } from "./locate-task.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { Resolution } from "./resolution.ts";
import { PriorityLevel } from "./priority-level.ts";
import { TaskStatus } from "./task-status.ts";
import { TaskId, TaskIdOrShort } from "./task.id.ts";
import { ManyTasksMatch } from "./many-tasks-match.rejection.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { Wait } from "./wait.ts";

export const TaskSummary = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
  priority: PriorityLevel,
  sectionId: Schema.NullOr(SectionId),
  parentId: Schema.NullOr(TaskId),
  labels: Schema.Array(LabelName),
});

export const RelatedTask = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  status: TaskStatus,
});

export const RelatedFollowUp = Schema.Struct({ ...RelatedTask.fields, kind: FollowUpKind });

export const RelatedElsewhere = Schema.Struct({ projectId: ProjectId, ...RelatedTask.fields });

export const TaskContextResult = Schema.Struct({
  project: Schema.Struct({ projectId: ProjectId, name: Schema.NonEmptyString }),
  task: Schema.Struct({
    taskId: TaskId,
    title: Schema.NonEmptyString,
    description: Schema.String,
    status: TaskStatus,
    priority: PriorityLevel,
    sectionId: Schema.NullOr(SectionId),
    parentId: Schema.NullOr(TaskId),
    labels: Schema.Array(Label),
    requestedBy: Schema.Array(PersonId),
    toAsk: Schema.Array(PersonId),
    blocked: Schema.Boolean,
    completion: Schema.NullOr(
      Schema.Struct({
        at: Schema.NullOr(Schema.DateTimeUtc),
        outcome: Schema.NullOr(Schema.NonEmptyString),
        revisitOn: Schema.NullOr(FollowUpDate),
        resolution: Resolution,
      }),
    ),
  }),
  ancestors: Schema.Array(TaskSummary),
  subtree: Schema.Array(TaskSummary),
  siblings: Schema.Array(TaskSummary),
  relations: Schema.Struct({
    blockedBy: Schema.Array(RelatedTask),
    blocks: Schema.Array(RelatedTask),
    followUpOf: Schema.Array(RelatedFollowUp),
    followedUpBy: Schema.Array(RelatedFollowUp),
    relatesTo: Schema.Array(RelatedElsewhere),
    waitingOn: Schema.Array(Wait),
  }),
  notes: Schema.Array(ShownNote),
  references: Schema.Array(Reference),
  openFyis: Schema.Array(ShownNote),
  reads: Schema.Array(ProjectRead.mapFields(Struct.pick(["sourceId", "from", "to", "at"]))),
  activity: Schema.Struct({
    entries: Schema.Array(ShownActivityEntry),
    cursor: Schema.NullOr(Schema.String),
  }),
});
export type TaskContextResult = typeof TaskContextResult.Type;

export class TaskContext extends Domain.Query(
  "TaskContext",
  {
    input: { taskId: TaskIdOrShort },
    success: TaskContextResult,
    waitsFor: [TaskActivity, SourceList, ProjectReads],
    middleware: [Session],
    rejects: [NoSuchTask, ManyTasksMatch],
  },
  {
    description: toolDescription(
      "Everything about one task in a single read, to catch up before working on it: " +
        "{ project, task, ancestors, subtree, siblings, relations, notes, references, openFyis, reads, activity }. " +
        "task includes its description, its labels in full, each { labelId, name, description, colour, group, retired }, requestedBy, toAsk (the people it has a question still to ask), whether it is blocked, and completion: { at, outcome, revisitOn, resolution } while it is completed, else null. ancestors run from the top-level task down to its parent; " +
        "subtree lists every subtask at any depth, flat with parentId. " +
        "siblings are the other subtasks of its parent, empty for a top-level task. These three list each task's labels as names. " +
        "relations has blockedBy, blocks, followUpOf and followedUpBy (each task with its status, and kind for follow-ups), " +
        "relatesTo (with projectId, in any of your projects) and waitingOn. " +
        "notes are all its notes, as TaskNotes gives them; openFyis are those that are FYIs still open. " +
        "references are the material its work drew on, each { referenceId, title, url, body, files, late, removed }; removed ones stay, marked removed. " +
        "reads are the reads of sources logged for this task, each { sourceId, from, to, at }, ordered by from. " +
        `activity is the first page of TaskActivityLog (${DefaultActivityPageSize} entries, oldest first): ` +
        "if its cursor isn't null, pass it as after to TaskActivityLog for the rest.",
      "catch-up",
      { taskId: "<task id>" },
    ),
  },
) {}

const summaryOf = (project: Active) => (task: Task) => ({
  taskId: task.taskId,
  title: task.title,
  status: task.status,
  priority: task.level,
  sectionId: task.sectionId,
  parentId: task.parentId,
  labels: labelNamesOf(project, task),
});

const relatedOf = (task: Task) => ({ taskId: task.taskId, title: task.title, status: task.status });

const ancestorsOf = (project: Active, task: Task): ReadonlyArray<Task> => {
  const path: Array<Task> = [];
  const seen = new Set<TaskId>([task.taskId]);
  for (let at = task.parentId; at !== null && !seen.has(at);) {
    seen.add(at);
    const parent = findTask(project, at);
    if (parent === undefined) break;
    path.unshift(parent);
    at = parent.parentId;
  }
  return path;
};

const subtreeOf = (project: Active, task: Task): ReadonlyArray<Task> => {
  const inside = new Set<TaskId>([task.taskId]);
  for (let grew = true; grew;) {
    grew = false;
    for (const t of project.tasks)
      if (t.parentId !== null && inside.has(t.parentId) && !inside.has(t.taskId)) {
        inside.add(t.taskId);
        grew = true;
      }
  }
  return project.tasks.filter((t) => t.taskId !== task.taskId && inside.has(t.taskId));
};

const siblingsOf = (project: Active, task: Task): ReadonlyArray<Task> =>
  task.parentId === null
    ? []
    : project.tasks.filter((t) => t.taskId !== task.taskId && t.parentId === task.parentId);

export const TaskContextLive = TaskContext.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    const logs = yield* TaskActivity;
    const lists = yield* SourceList;
    const projectReads = yield* ProjectReads;
    const readTask = yield* taskReader;
    return Effect.fn(function* ({ taskId: sent }) {
      const { spaceId, projectId, taskId, project, task } = yield* readTask(sent);

      const relatesTo: Array<typeof RelatedElsewhere.Type> = [];
      for (const ref of task.relatesTo) {
        const other =
          ref.projectId === projectId
            ? project
            : yield* projects.get(projectKey(spaceId, ref.projectId));
        const related = other._tag === "Active" ? findTask(other, ref.taskId) : undefined;
        if (related !== undefined)
          relatesTo.push({ projectId: ref.projectId, ...relatedOf(related) });
      }

      const log = yield* logs.get(taskActivityKey(spaceId, projectId, taskId)).pipe(Effect.orDie);
      const sources = yield* lists.get(spaceId).pipe(Effect.orDie);
      const activity = activityPage(log, sources, 0, DefaultActivityPageSize);
      const notes = showNotes(task.notes, log);
      const logged = yield* projectReads.get(projectKey(spaceId, projectId)).pipe(Effect.orDie);
      const linked = new Set(
        Option.match(sources, { onNone: () => [], onSome: (l) => l.sources })
          .filter((source) => source.projectIds.includes(projectId))
          .map((source) => source.sourceId),
      );
      const reads = readsForTask(logged, taskId)
        .filter((read) => linked.has(read.sourceId))
        .map(({ sourceId, from, to, at }) => ({ sourceId, from, to, at }));

      return {
        project: { projectId, name: project.name },
        task: {
          taskId: task.taskId,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.level,
          sectionId: task.sectionId,
          parentId: task.parentId,
          labels: labelsOf(project, task),
          requestedBy: task.requestedBy,
          toAsk: task.toAsk,
          blocked: openBlockers(project, task).length > 0,
          completion: completionOf(task),
        },
        ancestors: ancestorsOf(project, task).map(summaryOf(project)),
        subtree: subtreeOf(project, task).map(summaryOf(project)),
        siblings: siblingsOf(project, task).map(summaryOf(project)),
        relations: {
          blockedBy: task.blockedBy.flatMap((id) => {
            const blocker = findTask(project, id);
            return blocker === undefined ? [] : [relatedOf(blocker)];
          }),
          blocks: project.tasks.filter((t) => t.blockedBy.includes(taskId)).map(relatedOf),
          followUpOf: task.followUpOf.flatMap(({ taskId: of, kind }) => {
            const original = findTask(project, of);
            return original === undefined ? [] : [{ ...relatedOf(original), kind }];
          }),
          followedUpBy: project.tasks.flatMap((t) =>
            t.followUpOf
              .filter((f) => f.taskId === taskId)
              .map(({ kind }) => ({ ...relatedOf(t), kind })),
          ),
          relatesTo,
          waitingOn: task.waitingOn,
        },
        notes,
        references: task.references,
        openFyis: notes.filter((note) => note.fyi?.status === "open"),
        reads,
        activity,
      };
    });
  }),
);
