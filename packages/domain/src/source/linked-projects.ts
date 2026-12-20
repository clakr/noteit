import type { Read } from "@alchemy.run/domain/Decision";
import * as Effect from "effect/Effect";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import type { Project } from "../project/project.aggregate.ts";
import { type ProjectId, projectKey } from "../project/project.id.ts";
import type { UserId } from "../user/user.id.ts";

export const projectKeys = (spaceId: UserId, projectIds: ReadonlyArray<ProjectId>) => [
  ...new Set(projectIds.map((projectId) => projectKey(spaceId, projectId))),
];

export const existingProjects = Effect.fnUntraced(function* (
  projects: ReadonlyArray<Read<typeof Project>>,
  spaceId: UserId,
  projectIds: ReadonlyArray<ProjectId>,
) {
  for (const projectId of projectIds) {
    const read = projects.find((p) => p.id === projectKey(spaceId, projectId));
    if (read === undefined || read.state._tag !== "Active")
      return yield* new NoSuchProject({ projectId });
  }
  return [...new Set(projectIds)];
});
