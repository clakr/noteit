import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import {
  CreateProject,
  ProjectAlreadyExists,
  ProjectCreated,
} from "../src/project/create-project.command.ts";
import {
  CreateSection,
  SectionAlreadyExists,
  SectionCreated,
} from "../src/project/create-section.command.ts";
import { ListProjects } from "../src/project/list-projects.query.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import { NoSuchProject } from "../src/project/no-such-project.rejection.ts";
import { NoSuchSection } from "../src/project/no-such-section.rejection.ts";
import { Project } from "../src/project/project.aggregate.ts";
import { ProjectId, projectKey } from "../src/project/project.id.ts";
import { ProjectRenamed, RenameProject } from "../src/project/rename-project.command.ts";
import { RenameSection, SectionRenamed } from "../src/project/rename-section.command.ts";
import {
  ReorderSections,
  SectionOrderMismatch,
  SectionsReordered,
} from "../src/project/reorder-sections.command.ts";
import { SectionId } from "../src/project/section.id.ts";
import {
  ana,
  anaInClaudeCode,
  anaInOpenCode,
  anasShop,
  anasWebsite,
  ben,
  benInClaudeCode,
  bensWebsite,
  shop,
  storyOptions,
  website,
  websiteCreated,
  cites,
  citing,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const design = SectionId.make("s-design");
const build = SectionId.make("s-build");
const launch = SectionId.make("s-launch");

describe("CreateProject", () => {
  it.effect("creates a project in the user's space, attributed to the client that sent it", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" }),
      ),
      Story.then(anasWebsite, websiteCreated),
    ),
  );

  it.effect("attributes each write to the agent client that made it", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" }),
      ),
      Story.then(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(new CreateProject({ ...cites, spaceId: ana, projectId: shop, name: "Shop" })),
      Story.then(anasShop, new ProjectCreated({ ...cites, name: "Shop", actor: anaInOpenCode })),
    ),
  );

  it.effect("rejects a second project with the same id", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(
        new CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Another" }),
      ),
      Story.rejected(new ProjectAlreadyExists({ projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("lets two users choose the same project id without meeting", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(
        new CreateProject({ ...cites, spaceId: ben, projectId: website, name: "Ben's site" }),
      ),
      Story.then(
        bensWebsite,
        new ProjectCreated({ ...cites, name: "Ben's site", actor: benInClaudeCode }),
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a write to another user's space", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(
        new CreateProject({
          ...cites,
          spaceId: ana,
          projectId: ProjectId.make("p-new"),
          name: "Planted",
        }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(Project.ref(projectKey(ana, ProjectId.make("p-new")))),
      Story.when(new CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Hijack" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("treats a retry with the same commandId and the same id as the same write", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" }),
        {
          commandId: "c-1",
        },
      ),
      Story.then(anasWebsite, websiteCreated),
      Story.when(
        new CreateProject({ ...cites, spaceId: ana, projectId: website, name: "Website" }),
        {
          commandId: "c-1",
        },
      ),
      Story.then(anasWebsite),
    ),
  );
});

describe("RenameProject", () => {
  it.effect("renames a project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, anaInOpenCode),
      citing,
      Story.when(new RenameProject({ ...cites, spaceId: ana, projectId: website, name: "Web" })),
      Story.then(anasWebsite, new ProjectRenamed({ ...cites, name: "Web", actor: anaInOpenCode })),
    ),
  );

  it.effect("rejects renaming a project that doesn't exist", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(new RenameProject({ ...cites, spaceId: ana, projectId: website, name: "Web" })),
      Story.rejected(new NoSuchProject({ projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects renaming another user's project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new RenameProject({ ...cites, spaceId: ana, projectId: website, name: "Mine" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );
});

describe("ListProjects", () => {
  it.effect("lists only the signed-in user's projects, oldest first, with their names", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.given(anasShop, new ProjectCreated({ ...cites, name: "Shop", actor: anaInOpenCode })),
      Story.given(
        bensWebsite,
        new ProjectCreated({ ...cites, name: "Ben's site", actor: benInClaudeCode }),
      ),
      Story.given(anasWebsite, new ProjectRenamed({ ...cites, name: "Web", actor: anaInOpenCode })),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.query(
        ListProjects,
        { spaceId: ana },
        {
          projects: [
            { projectId: website, name: "Web" },
            { projectId: shop, name: "Shop" },
          ],
        },
      ),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(
        ListProjects,
        { spaceId: ben },
        { projects: [{ projectId: website, name: "Ben's site" }] },
      ),
    ),
  );

  it.effect("lists nothing for a user with no projects", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ListProjects, { spaceId: ben }, { projects: [] }),
    ),
  );

  it.effect("rejects listing another user's projects", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ListProjects, { spaceId: ana }),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
    ),
  );
});

describe("Sections", () => {
  const designCreated = new SectionCreated({
    ...cites,
    sectionId: design,
    name: "Design",
    actor: anaInClaudeCode,
  });
  const buildCreated = new SectionCreated({
    ...cites,
    sectionId: build,
    name: "Build",
    actor: anaInClaudeCode,
  });

  it.effect("creates sections in a project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "Design",
        }),
      ),
      Story.then(anasWebsite, designCreated),
    ),
  );

  it.effect("rejects a section in a project that doesn't exist", () =>
    story(
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "Design",
        }),
      ),
      Story.rejected(new NoSuchProject({ projectId: website })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a second section with the same id", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "Again",
        }),
      ),
      Story.rejected(new SectionAlreadyExists({ sectionId: design })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("treats a retry with the same commandId and the same id as the same write", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new CreateSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "Design",
        }),
        { commandId: "c-1" },
      ),
      Story.then(anasWebsite, designCreated),
      Story.when(
        new CreateSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "Design",
        }),
        { commandId: "c-1" },
      ),
      Story.then(anasWebsite),
    ),
  );

  it.effect("rejects a section in another user's project", () =>
    story(
      Story.given(anasWebsite, websiteCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(
        new CreateSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "Mine",
        }),
      ),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("renames a section, and rejects renaming one that doesn't exist", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new RenameSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: design,
          name: "UX",
        }),
      ),
      Story.then(
        anasWebsite,
        new SectionRenamed({ ...cites, sectionId: design, name: "UX", actor: anaInClaudeCode }),
      ),
      Story.when(
        new RenameSection({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionId: build,
          name: "Dev",
        }),
      ),
      Story.rejected(new NoSuchSection({ sectionId: build })),
      Story.then(anasWebsite),
    ),
  );

  it.effect("reorders sections, and rejects an order that doesn't list each one once", () =>
    story(
      Story.given(anasWebsite, websiteCreated, designCreated, buildCreated),
      Story.provide(CurrentActor, anaInClaudeCode),
      citing,
      Story.when(
        new ReorderSections({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionIds: [build, design],
        }),
      ),
      Story.then(
        anasWebsite,
        new SectionsReordered({ ...cites, sectionIds: [build, design], actor: anaInClaudeCode }),
      ),
      Story.when(
        new ReorderSections({ ...cites, spaceId: ana, projectId: website, sectionIds: [design] }),
      ),
      Story.rejected(new SectionOrderMismatch({ sectionIds: [build, design] })),
      Story.when(
        new ReorderSections({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionIds: [design, design],
        }),
      ),
      Story.rejected(new SectionOrderMismatch({ sectionIds: [build, design] })),
      Story.when(
        new ReorderSections({
          ...cites,
          spaceId: ana,
          projectId: website,
          sectionIds: [design, launch],
        }),
      ),
      Story.rejected(new SectionOrderMismatch({ sectionIds: [build, design] })),
      Story.then(anasWebsite),
    ),
  );
});
