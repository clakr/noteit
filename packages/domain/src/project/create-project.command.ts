import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { InProject, ProjectId } from "./project.id.ts";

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
    input: { ...InProject, name: Schema.NonEmptyString },
    events: [ProjectCreated],
    rejects: [NoAccess, ProjectAlreadyExists],
  },
  {
    description: toolDescription(
      "Create a project, an area of work that holds tasks. " +
        "Choose a new projectId and reuse it, with the same commandId, when you retry.",
      { spaceId: "<your userId>", projectId: "<new id>", name: "<name>" },
    ),
  },
) {}
