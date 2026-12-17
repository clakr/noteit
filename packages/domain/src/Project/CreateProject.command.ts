import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { ProjectId } from "./Project.id.ts";

export class ProjectCreated extends Domain.Event("ProjectCreated", { name: Schema.String }) {}

export class ProjectExists extends Domain.Rejection("ProjectExists", { projectId: ProjectId }) {}

export class CreateProject extends Domain.Command(
  "CreateProject",
  {
    input: { projectId: ProjectId, name: Schema.String },
    events: [ProjectCreated],
    rejects: [ProjectExists],
    reply: { projectId: ProjectId },
  },
  { description: "Create a project, a named area of work that owns its tasks." },
) {}
