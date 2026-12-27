import type { ProjectId } from "@noteit/domain/project/project.id";
import type { TaskId } from "@noteit/domain/task/task.id";
import { queryOptions } from "@tanstack/react-query";
import * as Effect from "effect/Effect";
import { type NoteitReads, runRead } from "./noteit-reads.ts";

export const whoAmI = (reads: NoteitReads) =>
  queryOptions({ queryKey: ["WhoAmI"], queryFn: () => runRead(reads.WhoAmI({})) });

export const listProjects = (reads: NoteitReads) =>
  queryOptions({
    queryKey: ["ListProjects"],
    queryFn: () => runRead(reads.ListProjects({})),
  });

export const projectOutline = (reads: NoteitReads, projectId: ProjectId) =>
  queryOptions({
    queryKey: ["ProjectOutline", projectId],
    queryFn: () => runRead(reads.ProjectOutline({ projectId })),
  });

export const taskContext = (reads: NoteitReads, taskId: TaskId) =>
  queryOptions({
    queryKey: ["TaskContext", taskId],
    queryFn: () => runRead(reads.TaskContext({ taskId })),
  });

const everyActivityPage = Effect.fnUntraced(function* (reads: NoteitReads, taskId: TaskId) {
  const pageAfter = (after: string | null) =>
    reads.TaskActivityLog({ taskId }, after === null ? {} : { after });
  let page = yield* pageAfter(null);
  const entries = [...page.entries];
  while (page.cursor !== null) {
    page = yield* pageAfter(page.cursor);
    entries.push(...page.entries);
  }
  return entries;
});

export const taskActivity = (reads: NoteitReads, taskId: TaskId) =>
  queryOptions({
    queryKey: ["TaskActivityLog", taskId],
    queryFn: () => runRead(everyActivityPage(reads, taskId)),
  });
