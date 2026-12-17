import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { Noteit } from "../src/Noteit.model.ts";
import { Project } from "../src/Project/Project.aggregate.ts";
import { CreateProject, ProjectCreated, ProjectExists } from "../src/Project/CreateProject.command.ts";

const story = Story.make(Noteit, {});
const project = Project.ref("p-1");

it.effect("creates a project, and rejects creating it twice", () =>
  story(
    Story.when(new CreateProject({ projectId: project.id, name: "Placeholder project" })),
    Story.then(project, new ProjectCreated({ name: "Placeholder project" })),
    Story.replied({ projectId: project.id }),
    Story.when(new CreateProject({ projectId: project.id, name: "Again" })),
    Story.rejected(new ProjectExists({ projectId: project.id })),
  ),
);
