import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NoteId } from "../note/note.id.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectKey } from "../project/project.id.ts";
import { TaskId } from "../task/task.id.ts";

const TaskWrite = Schema.Struct({ taskId: TaskId, at: Schema.DateTimeUtc });
export type TaskWrite = typeof TaskWrite.Type;

const NoteWrite = Schema.Struct({ ...TaskWrite.fields, noteId: NoteId });
export type NoteWrite = typeof NoteWrite.Type;

export const DayWrites = Schema.Struct({
  tasksCreated: Schema.Array(TaskWrite),
  tasksCompleted: Schema.Array(TaskWrite),
  notesAdded: Schema.Array(NoteWrite),
});
export type DayWrites = typeof DayWrites.Type;

export const NoDayWrites: DayWrites = { tasksCreated: [], tasksCompleted: [], notesAdded: [] };

const projectOf = ({ source }: { readonly source: { readonly id: ProjectKey } }): ProjectKey =>
  source.id;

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
    TaskCreated: (day, e, { at }) => ({
      ...day,
      tasksCreated: [...day.tasksCreated, { taskId: e.taskId, at }],
    }),
    TaskCompleted: (day, e, { at }) => ({
      ...day,
      tasksCompleted: [...day.tasksCompleted, { taskId: e.taskId, at }],
    }),
    NoteAdded: (day, e, { at }) => ({
      ...day,
      notesAdded: [...day.notesAdded, { taskId: e.taskId, noteId: e.noteId, at }],
    }),
    FyiAdded: (day, e, { at }) => ({
      ...day,
      notesAdded: [...day.notesAdded, { taskId: e.taskId, noteId: e.noteId, at }],
    }),
  },
}) {}
