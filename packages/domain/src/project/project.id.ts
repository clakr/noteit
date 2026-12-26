import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";
import { KeySeparator, UserId } from "../user/user.id.ts";

export const ProjectId = Uuid.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;

export const ProjectKey = Schema.NonEmptyString.pipe(Schema.brand("ProjectKey"));
export type ProjectKey = typeof ProjectKey.Type;

export const projectKey = (spaceId: UserId, projectId: ProjectId): ProjectKey =>
  ProjectKey.make(`${spaceId}${KeySeparator}${projectId}`);

export const spaceOf = (key: ProjectKey): UserId =>
  UserId.make(key.slice(0, key.indexOf(KeySeparator)));

export const projectIdOf = (key: ProjectKey): ProjectId =>
  ProjectId.make(key.slice(key.indexOf(KeySeparator) + 1));

export const InProject = { spaceId: UserId, projectId: ProjectId };
export type InProject = Schema.Struct.Type<typeof InProject>;
