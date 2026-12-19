import * as Layer from "effect/Layer";
import type { Actor } from "../src/current-actor.context.ts";
import { AttachmentFiles } from "../src/note/attachment-files.external.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { NoteitHandlers } from "../src/noteit.model.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { Project } from "../src/project/project.aggregate.ts";
import { ProjectId, projectKey } from "../src/project/project.id.ts";
import { UserId } from "../src/user/user.id.ts";

export const ana = UserId.make("u-ana");
export const ben = UserId.make("u-ben");
export const website = ProjectId.make("p-website");
export const shop = ProjectId.make("p-shop");

export const anaInClaudeCode: Actor = {
  userId: ana,
  client: { id: "c-claude-code", name: "Claude Code" },
};
export const anaInOpenCode: Actor = {
  userId: ana,
  client: { id: "c-opencode", name: "OpenCode" },
};
export const benInClaudeCode: Actor = {
  userId: ben,
  client: { id: "c-ben", name: "Claude Code" },
};

export const anasWebsite = Project.ref(projectKey(ana, website));
export const anasShop = Project.ref(projectKey(ana, shop));
export const bensWebsite = Project.ref(projectKey(ben, website));

export const websiteCreated = new ProjectCreated({ name: "Website", actor: anaInClaudeCode });

/** Stories over the whole model, in memory, where the story answers each attachment file removal. */
export const storyOptions = {
  layer: NoteitHandlers.pipe(Layer.provide(memoryUploadStorage())),
  stub: [AttachmentFiles],
} as const;
