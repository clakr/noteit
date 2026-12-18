import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../user/user.id.ts";
import { Project } from "./project.aggregate.ts";
import { ProjectId, projectIdOf, spaceOf } from "./project.id.ts";

export const ProjectSummary = Schema.Struct({ projectId: ProjectId, name: Schema.NonEmptyString });

/** The projects in each space, oldest first. Read through ListProjects, never served itself. */
export class ProjectList extends Domain.View("ProjectList", {
  from: [Project],
  key: UserId,
  keyOf: { Project: ({ source }) => spaceOf(source.id) },
  state: Schema.Struct({ projects: Schema.Array(ProjectSummary) }),
  initial: { projects: [] },
  evolve: {
    ProjectCreated: (list, e, { source }) => ({
      projects: [...list.projects, { projectId: projectIdOf(source.id), name: e.name }],
    }),
    ProjectRenamed: (list, e, { source }) => ({
      projects: list.projects.map((project) =>
        project.projectId === projectIdOf(source.id) ? { ...project, name: e.name } : project,
      ),
    }),
  },
}) {}
