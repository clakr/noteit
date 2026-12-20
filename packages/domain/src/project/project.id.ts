import * as Schema from "effect/Schema";
import { UserId } from "../user/user.id.ts";

export const ProjectId = Schema.NonEmptyString.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;

export const ProjectKey = Schema.NonEmptyString.pipe(Schema.brand("ProjectKey"));
export type ProjectKey = typeof ProjectKey.Type;

const Separator = "/";

export const projectKey = (spaceId: UserId, projectId: ProjectId): ProjectKey =>
  ProjectKey.make(`${spaceId}${Separator}${projectId}`);

export const spaceOf = (key: ProjectKey): UserId =>
  UserId.make(key.slice(0, key.indexOf(Separator)));

export const projectIdOf = (key: ProjectKey): ProjectId =>
  ProjectId.make(key.slice(key.indexOf(Separator) + 1));

export const InProject = { spaceId: UserId, projectId: ProjectId };
