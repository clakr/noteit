import * as Domain from "@alchemy.run/domain";
import type * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { NoteId } from "../note/note.id.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectKey } from "../project/project.id.ts";
import { RecordedResolution } from "../task/resolution.ts";
import { TaskId } from "../task/task.id.ts";

const TaskWrite = Schema.Struct({ taskId: TaskId, at: Schema.DateTimeUtc });
export type TaskWrite = typeof TaskWrite.Type;

const CompletedWrite = Schema.Struct({ ...TaskWrite.fields, resolution: RecordedResolution });
export type CompletedWrite = typeof CompletedWrite.Type;

const NoteWrite = Schema.Struct({ ...TaskWrite.fields, noteId: NoteId });
export type NoteWrite = typeof NoteWrite.Type;

export const DayWrites = Schema.Struct({
  tasksCreated: Schema.Array(TaskWrite),
  tasksCompleted: Schema.Array(CompletedWrite),
  notesAdded: Schema.Array(NoteWrite),
});
export type DayWrites = typeof DayWrites.Type;

export const NoDayWrites: DayWrites = { tasksCreated: [], tasksCompleted: [], notesAdded: [] };

const projectOf = ({ source }: { readonly source: { readonly id: ProjectKey } }): ProjectKey =>
  source.id;

const withNote = (
  history: DayWrites,
  { taskId, noteId }: { readonly taskId: TaskId; readonly noteId: NoteId },
  at: DateTime.Utc,
): DayWrites => ({ ...history, notesAdded: [...history.notesAdded, { taskId, noteId, at }] });

export class DayActivity extends Domain.View("DayActivity", {
  from: [Project],
  key: ProjectKey,
  keyOf: {
    TaskCreated: projectOf,
    TaskCompleted: projectOf,
    NoteAdded: projectOf,
    FyiAdded: projectOf,
  },
  state: DayWrites,
  initial: NoDayWrites,
  evolve: {
    TaskCreated: (history, e, { at }) => ({
      ...history,
      tasksCreated: [...history.tasksCreated, { taskId: e.taskId, at }],
    }),
    TaskCompleted: (history, e, { at }) => ({
      ...history,
      tasksCompleted: [
        ...history.tasksCompleted,
        { taskId: e.taskId, at, resolution: e.resolution },
      ],
    }),
    NoteAdded: (history, e, { at }) => withNote(history, e, at),
    FyiAdded: (history, e, { at }) => withNote(history, e, at),
  },
}) {}
