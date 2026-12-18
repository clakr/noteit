import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { type Actor, CurrentActor } from "../src/current-actor.context.ts";
import { Noteit, NoteitHandlers } from "../src/noteit.model.ts";
import {
  CreateProject,
  ProjectAlreadyExists,
  ProjectCreated,
} from "../src/project/create-project.command.ts";
import { Project } from "../src/project/project.aggregate.ts";
import { ProjectId, projectKey } from "../src/project/project.id.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { UserId } from "../src/user/user.id.ts";

const story = Story.make(Noteit, { layer: NoteitHandlers });

const ana = UserId.make("u-ana");
const ben = UserId.make("u-ben");
const website = ProjectId.make("p-website");

const anaInClaudeCode: Actor = {
  userId: ana,
  client: { id: "c-claude-code", name: "Claude Code" },
};
const anaInOpenCode: Actor = { userId: ana, client: { id: "c-opencode", name: "OpenCode" } };
const benInClaudeCode: Actor = { userId: ben, client: { id: "c-ben", name: "Claude Code" } };

const anasWebsite = Project.ref(projectKey(ana, website));
const bensWebsite = Project.ref(projectKey(ben, website));

describe("CreateProject", () => {
  it.effect("creates a project in the user's space, attributed to the client that sent it", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.when(new CreateProject({ spaceId: ana, projectId: website, name: "Website" })),
      Story.then(anasWebsite, new ProjectCreated({ name: "Website", actor: anaInClaudeCode })),
    ),
  );

  it.effect("attributes each write to the agent client that made it", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.when(new CreateProject({ spaceId: ana, projectId: website, name: "Website" })),
      Story.then(anasWebsite, new ProjectCreated({ name: "Website", actor: anaInClaudeCode })),
      Story.provide(CurrentActor, anaInOpenCode),
      Story.when(
        new CreateProject({ spaceId: ana, projectId: ProjectId.make("p-shop"), name: "Shop" }),
      ),
      Story.then(
        Project.ref(projectKey(ana, ProjectId.make("p-shop"))),
        new ProjectCreated({ name: "Shop", actor: anaInOpenCode }),
      ),
    ),
  );

  it.effect("rejects a second project with the same id", () =>
    story(
      Story.given(anasWebsite, new ProjectCreated({ name: "Website", actor: anaInClaudeCode })),
      Story.provide(CurrentActor, anaInOpenCode),
      Story.when(new CreateProject({ spaceId: ana, projectId: website, name: "Another" })),
      Story.rejected(new ProjectAlreadyExists({ projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets two users choose the same project id without meeting", () =>
    story(
      Story.given(anasWebsite, new ProjectCreated({ name: "Website", actor: anaInClaudeCode })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(new CreateProject({ spaceId: ben, projectId: website, name: "Ben's site" })),
      Story.then(bensWebsite, new ProjectCreated({ name: "Ben's site", actor: benInClaudeCode })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a write to another user's space", () =>
    story(
      Story.given(anasWebsite, new ProjectCreated({ name: "Website", actor: anaInClaudeCode })),
      Story.provide(CurrentActor, benInClaudeCode),
      Story.when(
        new CreateProject({ spaceId: ana, projectId: ProjectId.make("p-new"), name: "Planted" }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(Project.ref(projectKey(ana, ProjectId.make("p-new")))),
      Story.when(new CreateProject({ spaceId: ana, projectId: website, name: "Hijack" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("treats a retry with the same commandId as the same write", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      Story.when(new CreateProject({ spaceId: ana, projectId: website, name: "Website" }), {
        commandId: "c-1",
      }),
      Story.then(anasWebsite, new ProjectCreated({ name: "Website", actor: anaInClaudeCode })),
      Story.when(new CreateProject({ spaceId: ana, projectId: website, name: "Website" }), {
        commandId: "c-1",
      }),
      Story.then(anasWebsite),
    ),
  );
});
