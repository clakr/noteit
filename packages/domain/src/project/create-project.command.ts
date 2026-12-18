import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";
import { UserId } from "../user/user.id.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { ProjectId } from "./project.id.ts";

export class ProjectCreated extends Domain.Event("ProjectCreated", {
  name: Schema.NonEmptyString,
  actor: Actor,
}) {}

export class ProjectAlreadyExists extends Domain.Rejection(
  "ProjectAlreadyExists",
  { projectId: ProjectId },
  {
    description:
      "A project with this projectId already exists in this space. Pick another projectId.",
  },
) {}

export class CreateProject extends Domain.Command(
  "CreateProject",
  {
    middleware: [Session],
    input: { spaceId: UserId, projectId: ProjectId, name: Schema.NonEmptyString },
    events: [ProjectCreated],
    rejects: [NoAccess, ProjectAlreadyExists],
  },
  {
    description:
      'Create a project, an area of work that holds tasks. Arguments go under "input": ' +
      '{ "input": { "spaceId": "<your userId>", "projectId": "<new id>", "name": "<name>" } }. ' +
      "spaceId is your userId, from WhoAmI. " +
      "Choose a new projectId and reuse it, with the same commandId, when you retry.",
  },
) {}
