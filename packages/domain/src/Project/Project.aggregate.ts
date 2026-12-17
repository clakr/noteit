import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CreateProject, ProjectCreated, ProjectExists } from "./CreateProject.command.ts";
import { ProjectId } from "./Project.id.ts";

const ProjectState = Schema.Union([
  Schema.TaggedStruct("None", {}),
  Schema.TaggedStruct("Active", { projectId: ProjectId, name: Schema.String }),
]);

export class Project extends Domain.Aggregate("Project", {
  id: ProjectId,
  state: ProjectState,
  initial: { _tag: "None" },
  commands: [CreateProject],
  keyOf: (cmd) => cmd.projectId,
  decide: {
    CreateProject: (state, cmd) =>
      state._tag === "None"
        ? [new ProjectCreated({ name: cmd.name })]
        : new ProjectExists({ projectId: cmd.projectId }),
  },
  evolve: {
    ProjectCreated: (_, event, envelope) => ({
      _tag: "Active" as const,
      projectId: envelope.id,
      name: event.name,
    }),
  },
  reply: {
    CreateProject: (state) => ({ projectId: state._tag === "Active" ? state.projectId : ProjectId.make("") }),
  },
}) {}
