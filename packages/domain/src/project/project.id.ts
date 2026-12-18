import * as Schema from "effect/Schema";
import type { UserId } from "../user/user.id.ts";

/** The id a client chooses for a project, unique within its space. */
export const ProjectId = Schema.NonEmptyString.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;

/** A project's key: the id of the space it lives in, then its project id. */
export const ProjectKey = Schema.NonEmptyString.pipe(Schema.brand("ProjectKey"));
export type ProjectKey = typeof ProjectKey.Type;

export const projectKey = (spaceId: UserId, projectId: ProjectId): ProjectKey =>
  ProjectKey.make(`${spaceId}/${projectId}`);
