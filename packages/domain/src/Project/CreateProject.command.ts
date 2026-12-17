import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../CurrentActor.context.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User/User.id.ts";
import { NoAccess } from "./NoAccess.rejection.ts";
import { ProjectId } from "./Project.id.ts";

export class ProjectCreated extends Domain.Event("ProjectCreated", {
  name: Schema.NonEmptyString,
  actor: Actor,
}) {}

export class ProjectAlreadyExists extends Domain.Rejection(
  "ProjectAlreadyExists",
  { projectId: ProjectId },
  { description: "A project with this projectId already exists in this space. Pick another projectId." },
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
