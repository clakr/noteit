import type { Read } from "@alchemy.run/domain/Decision";
import * as Effect from "effect/Effect";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { activeProject, Project } from "../project/project.aggregate.ts";
import { type ProjectId, projectKey } from "../project/project.id.ts";
import type { Citation } from "../source/citation.ts";
import type { UserId } from "../user/user.id.ts";
import type { TaskRef } from "./task-ref.ts";
import type { TaskId } from "./task.id.ts";

export interface RelatesToInput {
  readonly spaceId: UserId;
  readonly projectId: ProjectId;
  readonly taskId: TaskId;
  readonly related: TaskRef;
}

export const linkedProjects = (cmd: RelatesToInput) => ({
  projects: [
    ...new Set([
      projectKey(cmd.spaceId, cmd.projectId),
      projectKey(cmd.spaceId, cmd.related.projectId),
    ]),
  ],
});

export const linkedProject = Effect.fnUntraced(function* (
  projects: ReadonlyArray<Read<typeof Project>>,
  spaceId: UserId,
  projectId: ProjectId,
  source?: Citation,
) {
  const read = projects.find((p) => p.id === projectKey(spaceId, projectId));
  if (read === undefined) return yield* new NoSuchProject({ projectId });
  const project = yield* activeProject(read.state, {
    spaceId,
    projectId,
    ...(source === undefined ? {} : { source }),
  });
  return { read, project };
});
