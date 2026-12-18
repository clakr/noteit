import * as Schema from "effect/Schema";
import { UserId } from "../user/user.id.ts";

/** The id a client chooses for a project, unique within its space. */
export const ProjectId = Schema.NonEmptyString.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;

/** A project's key: the id of the space it lives in, then its project id. */
export const ProjectKey = Schema.NonEmptyString.pipe(Schema.brand("ProjectKey"));
export type ProjectKey = typeof ProjectKey.Type;

const Separator = "/";

export const projectKey = (spaceId: UserId, projectId: ProjectId): ProjectKey =>
  ProjectKey.make(`${spaceId}${Separator}${projectId}`);

/** The space a project lives in. A user id never holds the separator, so the first one ends it. */
export const spaceOf = (key: ProjectKey): UserId =>
  UserId.make(key.slice(0, key.indexOf(Separator)));

export const projectIdOf = (key: ProjectKey): ProjectId =>
  ProjectId.make(key.slice(key.indexOf(Separator) + 1));

/** The fields every command and query on one project carries, so `keyOf` can find it. */
export const InProject = { spaceId: UserId, projectId: ProjectId };
