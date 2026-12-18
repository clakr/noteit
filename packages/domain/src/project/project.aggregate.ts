import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentActor } from "../current-actor.context.ts";
import { CreateProject, ProjectAlreadyExists, ProjectCreated } from "./create-project.command.ts";
import { ProjectKey, projectKey } from "./project.id.ts";
import { checkProjectAccess } from "./project-access.ts";

export const ProjectState = Schema.Union([
  Schema.TaggedStruct("Unborn", {}),
  Schema.TaggedStruct("Active", { name: Schema.NonEmptyString }),
]);

export class Project extends Domain.Aggregate("Project", {
  id: ProjectKey,
  state: ProjectState,
  initial: { _tag: "Unborn" },
  commands: [CreateProject],
  keyOf: (cmd) => projectKey(cmd.spaceId, cmd.projectId),
  decide: {
    CreateProject: Effect.fn(function* (project, cmd) {
      yield* checkProjectAccess(cmd.spaceId);
      if (project._tag !== "Unborn")
        return yield* new ProjectAlreadyExists({ projectId: cmd.projectId });
      return [new ProjectCreated({ name: cmd.name, actor: yield* CurrentActor })];
    }),
  },
  evolve: {
    ProjectCreated: (_, e) => ({ _tag: "Active" as const, name: e.name }),
  },
}) {}
