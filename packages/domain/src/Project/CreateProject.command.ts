import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { ProjectId } from "./Project.id.ts";

export class ProjectCreated extends Domain.Event("ProjectCreated", {
  name: Schema.NonEmptyString,
}) {}

export class ProjectAlreadyExists extends Domain.Rejection(
  "ProjectAlreadyExists",
  { projectId: ProjectId },
  { description: "A project with this projectId already exists. Pick another projectId." },
) {}

export class CreateProject extends Domain.Command(
  "CreateProject",
  {
    input: { projectId: ProjectId, name: Schema.NonEmptyString },
    events: [ProjectCreated],
    rejects: [ProjectAlreadyExists],
  },
  {
    description:
      'Create a project, an area of work that holds tasks. Arguments go under "input": ' +
      '{ "input": { "projectId": "<new id>", "name": "<name>" } }. ' +
      "Choose a new projectId and reuse it, with the same commandId, when you retry.",
  },
) {}
