import type { ProjectId } from "@noteit/domain/project/project.id";
import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import { type TaskId, TaskIdOrShort } from "@noteit/domain/task/task.id";
import { type QueryClient, queryOptions, skipToken } from "@tanstack/react-query";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { type NoteitReads, ReadFailed, runRead } from "./noteit-reads.ts";

export const whoAmI = (reads: NoteitReads) =>
  queryOptions({ queryKey: ["WhoAmI"], queryFn: () => runRead(reads.WhoAmI({})) });

export const listProjects = (reads: NoteitReads) =>
  queryOptions({
    queryKey: ["ListProjects"],
    queryFn: () => runRead(reads.ListProjects({})),
  });

export const listPeople = (reads: NoteitReads) =>
  queryOptions({ queryKey: ["ListPeople"], queryFn: () => runRead(reads.ListPeople({})) });

export const projectOutline = (reads: NoteitReads, projectId: ProjectId | undefined) =>
  queryOptions({
    queryKey: ["ProjectOutline", projectId],
    queryFn:
      projectId === undefined ? skipToken : () => runRead(reads.ProjectOutline({ projectId })),
  });

const decodeTaskIdOrShort = Schema.decodeUnknownOption(TaskIdOrShort);

const taskContextKey = (taskIdParam: string | undefined) => ["TaskContext", taskIdParam];

const readTaskContext = async (reads: NoteitReads, taskIdParam: string, client: QueryClient) => {
  const taskId = Option.getOrUndefined(decodeTaskIdOrShort(taskIdParam));
  if (taskId === undefined) throw new ReadFailed({ reason: "NoSuchTask" });
  const context = await runRead(reads.TaskContext({ taskId }));
  if (context.task.taskId !== taskId)
    client.setQueryData<TaskContextResult>(
      taskContextKey(context.task.taskId),
      (loaded) => loaded ?? context,
    );
  return context;
};

export const taskContext = (reads: NoteitReads, taskIdParam: string | undefined) =>
  queryOptions({
    queryKey: taskContextKey(taskIdParam),
    queryFn:
      taskIdParam === undefined
        ? skipToken
        : ({ client }) => readTaskContext(reads, taskIdParam, client),
  });

export const day = (
  reads: NoteitReads,
  on: string | undefined,
  timeZone: DateTime.TimeZone.Named,
) =>
  queryOptions({
    queryKey: ["Day", on, DateTime.zoneToString(timeZone)],
    queryFn: on === undefined ? skipToken : () => runRead(reads.Day({ on, timeZone })),
  });

export const activeDays = (reads: NoteitReads, month: string, timeZone: DateTime.TimeZone.Named) =>
  queryOptions({
    queryKey: ["ActiveDays", month, DateTime.zoneToString(timeZone)],
    queryFn: () => runRead(reads.ActiveDays({ month, timeZone })),
  });

const firstPage: { readonly after?: string } = {};

const everyActivityEntry = (reads: NoteitReads, taskId: TaskId) =>
  Stream.runCollect(
    Stream.paginate(firstPage, (page) =>
      reads
        .TaskActivityLog({ taskId }, page)
        .pipe(
          Effect.map(({ entries, cursor }) => [
            entries,
            Option.map(Option.fromNullOr(cursor), (after) => ({ after })),
          ]),
        ),
    ),
  );

export const taskActivity = (reads: NoteitReads, taskId: TaskId) =>
  queryOptions({
    queryKey: ["TaskActivityLog", taskId],
    queryFn: () => runRead(everyActivityEntry(reads, taskId)),
  });
