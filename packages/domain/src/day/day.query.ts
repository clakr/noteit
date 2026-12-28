import * as Domain from "@alchemy.run/domain";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Order from "effect/Order";
import * as Schema from "effect/Schema";
import { CalendarDay } from "../calendar-day.ts";
import { ProjectList } from "../project/project-list.view.ts";
import { currentSpace } from "../current-actor.context.ts";
import { NoteId } from "../note/note.id.ts";
import { type Active, Project, type Task } from "../project/project.aggregate.ts";
import { ProjectId, projectKey } from "../project/project.id.ts";
import { Session } from "../session.middleware.ts";
import { Resolution } from "../task/resolution.ts";
import { TaskStatus } from "../task/task-status.ts";
import { TaskId } from "../task/task.id.ts";
import { TimeZone } from "../time-zone.ts";
import { toolDescription } from "../tool-description.ts";
import { DayActivity, type DayWrites, type TaskWrite } from "./day-activity.view.ts";
import { localDayOf, projectWritesReader } from "./day-writes.ts";

export const DayTask = Schema.Struct({
  taskId: TaskId,
  title: Schema.NonEmptyString,
  projectId: ProjectId,
  projectName: Schema.NonEmptyString,
  at: Schema.DateTimeUtc,
});
export const DayTaskWithStatus = Schema.Struct({ ...DayTask.fields, status: TaskStatus });
export const DayCompletion = Schema.Struct({
  ...DayTaskWithStatus.fields,
  resolution: Resolution,
});
export const DayNote = Schema.Struct({
  ...DayTask.fields,
  noteId: NoteId,
  body: Schema.NonEmptyString,
});

const newestFirst = <A extends { readonly at: DateTime.Utc }>(
  entries: ReadonlyArray<A>,
): Array<A> =>
  Arr.sort(entries, Order.flip(Order.mapInput(DateTime.Order, (entry: A) => entry.at)));

interface ProjectOnDay {
  readonly projectId: ProjectId;
  readonly project: Active;
  readonly writes: DayWrites;
}

type DayTaskEntry = typeof DayTask.Type;

const entriesOn = <W extends TaskWrite, E extends { readonly at: DateTime.Utc }>(
  projects: ReadonlyArray<ProjectOnDay>,
  isOn: (write: TaskWrite) => boolean,
  writesOf: (writes: DayWrites) => ReadonlyArray<W>,
  show: (entry: DayTaskEntry, task: Task, write: W) => Option.Option<E>,
): Array<E> =>
  newestFirst(
    Arr.flatten(
      projects.map(({ projectId, project, writes }) =>
        Arr.flatMap(writesOf(writes).filter(isOn), (write) =>
          Option.toArray(
            Option.flatMap(
              Arr.findFirst(project.tasks, (task) => task.taskId === write.taskId),
              (task) =>
                show(
                  {
                    taskId: write.taskId,
                    title: task.title,
                    projectId,
                    projectName: project.name,
                    at: write.at,
                  },
                  task,
                  write,
                ),
            ),
          ),
        ),
      ),
    ),
  );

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
      tasksCreated: Schema.Array(DayTaskWithStatus),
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
        "It answers { tasksCreated, tasksCompleted, notesAdded }, each entry { taskId, title, projectId, projectName, at }; created tasks and completions add the task's status now, completions also the resolution that completion recorded, notes add noteId and body. Titles, names, status and bodies are as they are now.",
      "activity",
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
      const withWritesOn = (yield* readProjectWrites()).filter(({ writes }) =>
        [...writes.tasksCreated, ...writes.tasksCompleted, ...writes.notesAdded].some(isOn),
      );
      const projectsOnDay = Arr.flatten(
        yield* Effect.forEach(withWritesOn, ({ projectId, writes }) =>
          Effect.map(projects.get(projectKey(spaceId, projectId)), (project) =>
            project._tag === "Active" ? [{ projectId, project, writes }] : [],
          ),
        ),
      );
      return {
        tasksCreated: entriesOn(
          projectsOnDay,
          isOn,
          (writes) => writes.tasksCreated,
          (entry, task) => Option.some({ ...entry, status: task.status }),
        ),
        tasksCompleted: entriesOn(
          projectsOnDay,
          isOn,
          (writes) => writes.tasksCompleted,
          (entry, task, write) =>
            Option.some({ ...entry, status: task.status, resolution: write.resolution }),
        ),
        notesAdded: entriesOn(
          projectsOnDay,
          isOn,
          (writes) => writes.notesAdded,
          (entry, task, write) =>
            Option.map(
              Arr.findFirst(task.notes, (note) => note.noteId === write.noteId),
              (note) => ({ ...entry, noteId: note.noteId, body: note.body }),
            ),
        ),
      };
    });
  }),
);
