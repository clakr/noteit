import * as Effect from "effect/Effect";
import { currentSpace } from "../current-actor.context.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { Project } from "./project.aggregate.ts";
import { type ProjectId, projectKey } from "./project.id.ts";

export const projectReader = Effect.gen(function* () {
  const projects = yield* Project;
  return Effect.fnUntraced(function* (projectId: ProjectId) {
    const spaceId = yield* currentSpace;
    const project = yield* projects.get(projectKey(spaceId, projectId));
    if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
    return { spaceId, project };
  });
});
