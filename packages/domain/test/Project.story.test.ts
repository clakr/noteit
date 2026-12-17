import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/Noteit.model.ts";
import { Project } from "../src/Project/Project.aggregate.ts";
import { CreateProject, ProjectAlreadyExists, ProjectCreated } from "../src/Project/CreateProject.command.ts";

const story = Story.make(Noteit, {});
const website = Project.ref("p-website");

describe("CreateProject", () => {
  it.effect("creates a project", () =>
    story(
      Story.when(new CreateProject({ projectId: website.id, name: "Website" })),
      Story.then(website, new ProjectCreated({ name: "Website" })),
    ),
  );

  it.effect("rejects a second project with the same id", () =>
    story(
      Story.given(website, new ProjectCreated({ name: "Website" })),
      Story.when(new CreateProject({ projectId: website.id, name: "Another" })),
      Story.rejected(new ProjectAlreadyExists({ projectId: website.id })),
      Story.then(website),
    ),
  );

  it.effect("treats a retry with the same commandId as the same write", () =>
    story(
      Story.when(new CreateProject({ projectId: website.id, name: "Website" }), { commandId: "c-1" }),
      Story.then(website, new ProjectCreated({ name: "Website" })),
      Story.when(new CreateProject({ projectId: website.id, name: "Website" }), { commandId: "c-1" }),
      Story.then(website),
    ),
  );
});
