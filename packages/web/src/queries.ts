import type { ProjectId } from "@noteit/domain/project/project.id";
import type { TaskId } from "@noteit/domain/task/task.id";
import { queryOptions } from "@tanstack/react-query";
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
