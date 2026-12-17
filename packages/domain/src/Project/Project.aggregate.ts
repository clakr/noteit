import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CreateProject, ProjectAlreadyExists, ProjectCreated } from "./CreateProject.command.ts";
import { ProjectId } from "./Project.id.ts";

export const ProjectState = Schema.Union([
  Schema.TaggedStruct("Unborn", {}),
  Schema.TaggedStruct("Active", { name: Schema.NonEmptyString }),
]);

export class Project extends Domain.Aggregate("Project", {
  id: ProjectId,
  state: ProjectState,
  initial: { _tag: "Unborn" },
  commands: [CreateProject],
  keyOf: (cmd) => cmd.projectId,
  decide: {
    CreateProject: (project, cmd) =>
      project._tag === "Unborn"
        ? [new ProjectCreated({ name: cmd.name })]
        : new ProjectAlreadyExists({ projectId: cmd.projectId }),
  },
  evolve: {
    ProjectCreated: (_, e) => ({ _tag: "Active" as const, name: e.name }),
  },
}) {}
