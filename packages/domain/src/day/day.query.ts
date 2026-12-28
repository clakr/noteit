import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CalendarDay } from "../calendar-day.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { currentSpace } from "../current-actor.context.ts";
import { NoteId } from "../note/note.id.ts";
import { Project } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { Session } from "../session.middleware.ts";
import { TaskStatus } from "../task/task-status.ts";
import { TaskId } from "../task/task.id.ts";
import { TimeZone } from "../time-zone.ts";
import { toolDescription } from "../tool-description.ts";
import { DayActivity, type TaskWrite } from "./day-activity.view.ts";
import { localDayOf, projectWritesReader } from "./day-writes.ts";

export const DayTask = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  projectId: ProjectId,
  projectName: Schema.NonEmptyString,
  at: Schema.DateTimeUtc,
});
export const DayCompletion = Schema.Struct({ ...DayTask.fields, status: TaskStatus });
export const DayNote = Schema.Struct({
  ...DayTask.fields,
  noteId: NoteId,
  body: Schema.NonEmptyString,
});

const newestFirst = <A extends { readonly at: DateTime.Utc }>(
  entries: ReadonlyArray<A>,
): ReadonlyArray<A> =>
  entries.toSorted((a, b) => DateTime.toEpochMillis(b.at) - DateTime.toEpochMillis(a.at));

export class Day extends Domain.Query(
  "Day",
  {
    input: {
      on: CalendarDay.annotateKey({ description: "The day, as YYYY-MM-DD." }),
      timeZone: TimeZone.annotateKey({
        description:
          "The user's IANA timezone, such as Europe/Berlin: the day runs from midnight to midnight there.",
      }),
    },
    success: Schema.Struct({
      tasksCreated: Schema.Array(DayTask),
      tasksCompleted: Schema.Array(DayCompletion),
      notesAdded: Schema.Array(DayNote),
    }),
    waitsFor: [DayActivity, ProjectList],
    middleware: [Session],
  },
  {
    description: toolDescription(
      "What happened on one day across all your projects, by every actor: the tasks created, every completion recorded (even if the task was reopened later) and the notes added that day, FYIs and late notes included, each newest first. " +
        "The day runs from midnight to midnight in timeZone; nothing stores the user's timezone, so pass it. A note edited that day counts only on the day it was added. " +
        "It answers { tasksCreated, tasksCompleted, notesAdded }, each entry { taskId, title, projectId, projectName, at }; completions add the task's status now, notes add noteId and body. Titles, names, status and bodies are as they are now.",
      { on: "<YYYY-MM-DD>", timeZone: "<IANA timezone, such as Europe/Berlin>" },
    ),
  },
) {}

export const DayLive = Day.toLayer(
  Effect.gen(function* () {
    const readProjectWrites = yield* projectWritesReader;
    const projects = yield* Project;
    return Effect.fn(function* ({ on, timeZone }) {
      const spaceId = yield* currentSpace;
      const isOn = (write: TaskWrite) => localDayOf(write.at, timeZone) === on;
      const tasksCreated = [];
      const tasksCompleted = [];
      const notesAdded = [];
      for (const { projectId, writes } of yield* readProjectWrites()) {
        const created = writes.tasksCreated.filter(isOn);
        const completed = writes.tasksCompleted.filter(isOn);
        const notes = writes.notesAdded.filter(isOn);
        if (created.length + completed.length + notes.length === 0) continue;
        const project = yield* projects.get(projectKey(spaceId, projectId));
        if (project._tag !== "Active") continue;
        const entryOf = ({ taskId, at }: TaskWrite) => {
          const task = project.tasks.find((candidate) => candidate.taskId === taskId);
          return task === undefined
            ? []
            : [
                {
                  task,
                  entry: { taskId, title: task.title, projectId, projectName: project.name, at },
                },
              ];
        };
        tasksCreated.push(...created.flatMap(entryOf).map(({ entry }) => entry));
        tasksCompleted.push(
          ...completed
            .flatMap(entryOf)
            .map(({ task, entry }) => ({ ...entry, status: task.status })),
        );
        notesAdded.push(
          ...notes.flatMap((write) =>
            entryOf(write).flatMap(({ task, entry }) => {
              const note = task.notes.find((candidate) => candidate.noteId === write.noteId);
              return note === undefined ? [] : [{ ...entry, noteId: note.noteId, body: note.body }];
            }),
          ),
        );
      }
      return {
        tasksCreated: newestFirst(tasksCreated),
        tasksCompleted: newestFirst(tasksCompleted),
        notesAdded: newestFirst(notesAdded),
      };
    });
  }),
);
