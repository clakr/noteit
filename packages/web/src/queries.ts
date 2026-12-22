import type { ProjectId } from "@noteit/domain/project/project.id";
import type { TaskId } from "@noteit/domain/task/task.id";
import type { UserId } from "@noteit/domain/user/user.id";
import { queryOptions } from "@tanstack/react-query";
import { type NoteitReads, runRead } from "./noteit-reads.ts";

export const whoAmI = (reads: NoteitReads) =>
  queryOptions({ queryKey: ["WhoAmI"], queryFn: () => runRead(reads.WhoAmI({})) });

export const listProjects = (reads: NoteitReads, spaceId: UserId) =>
  queryOptions({
    queryKey: ["ListProjects", spaceId],
    queryFn: () => runRead(reads.ListProjects({ spaceId })),
  });

export const projectOutline = (reads: NoteitReads, spaceId: UserId, projectId: ProjectId) =>
  queryOptions({
    queryKey: ["ProjectOutline", spaceId, projectId],
    queryFn: () => runRead(reads.ProjectOutline({ spaceId, projectId })),
  });

export const taskContext = (
  reads: NoteitReads,
  spaceId: UserId,
  projectId: ProjectId,
  taskId: TaskId,
) =>
  queryOptions({
    queryKey: ["TaskContext", spaceId, projectId, taskId],
    queryFn: () => runRead(reads.TaskContext({ spaceId, projectId, taskId })),
  });
