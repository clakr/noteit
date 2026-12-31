import { Story } from "@alchemy.run/domain/Story";
import * as DateTime from "effect/DateTime";
import * as Layer from "effect/Layer";
import type { Actor } from "../src/current-actor.context.ts";
import { AttachmentFiles } from "../src/note/attachment-files.external.ts";
import { AttachmentId } from "../src/note/attachment.id.ts";
import { LabelId } from "../src/label/label.id.ts";
import { NoteId } from "../src/note/note.id.ts";
import { memoryUploadStorage } from "../src/note/upload-storage.ts";
import { NoteitHandlers } from "../src/noteit.model.ts";
import { PersonId } from "../src/people/person.id.ts";
import { ReferenceId } from "../src/reference/reference.id.ts";
import { ProjectCreated } from "../src/project/create-project.command.ts";
import { Project } from "../src/project/project.aggregate.ts";
import { ProjectId, projectKey } from "../src/project/project.id.ts";
import { SectionId } from "../src/project/section.id.ts";
import { CitedSource } from "../src/source/cited-source.context.ts";
import type { SourceKind } from "../src/source/source-kind.ts";
import { SourceId } from "../src/source/source.id.ts";
import { TaskIndex, TaskIndexed } from "../src/task/task-index.aggregate.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UserId } from "../src/user/user.id.ts";

export const afterAttachment = AttachmentId.make("1bad50bc-9994-483c-a212-ce7c5fabacf6");
export const agentSource = SourceId.make("80de832b-3b80-42dc-b0b1-f9fa5cf70c70");
export const analytics = TaskId.make("57bd42d5-4ce2-499e-93b5-d2da07041bef");
export const banner = TaskId.make("6835b740-fcc0-49ee-a39c-aeb3af4fa974");
export const beforeAttachment = AttachmentId.make("79cf54ae-de21-4bdc-b490-37e14761fd19");
export const benSource = SourceId.make("113a8966-6327-42f0-b7d1-04c954bd045a");
export const brandSite = ReferenceId.make("52af5b3a-e888-46c5-90fe-e778bded357f");
export const blog = ProjectId.make("e84e8ff5-a12e-48e8-8e50-bb995224f4a7");
export const buildSection = SectionId.make("0985463c-6be6-4e92-ad30-1c3a50356513");
export const buildTask = TaskId.make("63343d8a-8df6-443f-9ff7-62fb12c4186e");
export const bugLabel = LabelId.make("4c0a7c52-6d0e-4a59-8f5b-0a3d1c7e9b21");
export const callSource = SourceId.make("4464365e-f151-429e-bb55-724f5b3836a0");
export const carla = PersonId.make("9c04d385-a0bc-4d24-90e1-182eac0abaee");
export const cart = TaskId.make("2018df2b-ccda-4ffb-a185-3c109935719b");
export const chat = SourceId.make("54cf911d-b0fe-47df-ae9c-342ec53aa4af");
export const checkout = TaskId.make("9f2f7cfb-9d86-4842-b90b-2a94a0ad4595");
export const copyNote = NoteId.make("8449139b-6a3f-46bb-a1bd-cf8b28ed39fd");
export const copyTask = TaskId.make("792086ae-00e8-4455-ab15-6e27d73ebc6c");
export const dan = PersonId.make("a37efe29-3315-41d5-a784-5e4f7ee8537c");
export const delivery = TaskId.make("fdd8a134-797b-42dd-bb06-fab209f38120");
export const depotSource = SourceId.make("19c56df1-7daf-47e1-a89a-91775578651d");
export const designSection = SectionId.make("793efb7d-eb0d-4dcd-8926-cd2f8bbb2c0d");
export const designTask = TaskId.make("8968a80c-0eb7-4d29-be10-dedf681567ef");
export const draftNote = NoteId.make("1ae78dc5-ff6d-4fb7-b84d-51a7db269ce8");
export const elsewhere = ProjectId.make("13216740-35ae-4a2f-ab34-98c6c37db986");
export const eve = PersonId.make("ea2d149f-02e5-4b7e-8bf4-e5d764836a7a");
export const evidence = NoteId.make("a855a5bb-318d-4f30-9912-204d9477964b");
export const finalNote = NoteId.make("617d64ed-7085-457c-8a39-2402a9746576");
export const footer = TaskId.make("18e9ec77-1c28-4f08-b3f9-612b15ce6922");
export const fyiNote = NoteId.make("8a09394c-8395-4362-baa1-934b795d1241");
export const hero = TaskId.make("8bdc9eb2-6de5-4e9e-96aa-c0fd4218e209");
export const heroCopy = TaskId.make("ccd59106-180c-4f2b-b9dc-3645e873eaf6");
export const homepage = TaskId.make("7bef7a53-f575-499c-99ac-d87eecc3d9ac");
export const hugeAttachment = AttachmentId.make("831cf69e-7bb8-4c89-9a49-4f3cc81cfa4e");
export const latestNote = NoteId.make("bf404dea-5f1d-4c3f-aeea-a120dd975879");
export const launchNote = NoteId.make("b4ec3e1a-01b0-416e-ba7f-ab9bac2cc10c");
export const launchSection = SectionId.make("87954d3d-641d-4808-859a-b43bf0115aa0");
export const launchTask = TaskId.make("a97caa82-888b-415b-91ac-6a24a7864776");
export const linkNote = NoteId.make("a7bf9013-8bd1-422d-ad16-ce5f93523929");
export const missingAttachment = AttachmentId.make("ac02b382-58be-4556-90bb-5b9323285d7c");
export const missingReference = ReferenceId.make("87d042d7-36c5-4ed5-ae76-55059b0adc4c");
export const missingNote = NoteId.make("84759201-a9ae-4508-b65b-856b86b908a2");
export const missingSource = SourceId.make("14836165-97c0-42b6-acf4-e5dab311d127");
export const missingTask = TaskId.make("79296eda-9103-4a6b-a544-1ed487699081");
export const newProject = ProjectId.make("fcece6ca-181b-41b3-a359-de3bae52b3e1");
export const nobodyPerson = PersonId.make("84d5bd41-ae23-4bda-8a8b-37504f6d3df3");
export const note2 = NoteId.make("4d69f524-153a-49ef-ba33-17dbb0a754a6");
export const oldNote = NoteId.make("bed2949c-e482-4a86-bffd-7fb8f9776035");
export const oldTask = TaskId.make("95b98633-fd89-41c1-b441-60f3d2fa9f2f");
export const onFooter = NoteId.make("9bf33dd0-9299-4a2b-b1f0-4650ded5b72f");
export const needsInfoLabel = LabelId.make("b7e2f0c4-1f3a-4d86-9c57-2e8d5a6f4c32");
export const openNote = NoteId.make("22ea378b-9404-4ac5-ab25-f6cd9b47b82f");
export const otherNote = NoteId.make("b6550a8f-97a1-4825-a8c0-8d2b6398d633");
export const pageAttachment = AttachmentId.make("af789ed3-ba3a-4f9a-a760-e78b932bfb2c");
export const plainNote = NoteId.make("76b07cf0-66fd-4e60-9708-8ce217e0b30f");
export const prices = TaskId.make("5069e93f-8c4f-41f2-b442-842bb2aaf5bb");
export const quoteFile = ReferenceId.make("93aac502-aac7-4e01-b53b-a742130136c8");
export const readyLabel = LabelId.make("e15d9a68-3b7c-4f02-a6e4-7c9b8d1f5a43");
export const relayedSource = SourceId.make("d88b3ccf-a762-40dc-b707-48e35823d6c9");
export const research = TaskId.make("7266331d-2cb0-456d-9650-0b50c4333863");
export const sessionSource = SourceId.make("7d6f8e08-5020-43ba-a2c1-1424d666f9fa");
export const shelves = TaskId.make("8d307eff-8920-4a8f-8e86-46ac3574245d");
export const shop = ProjectId.make("dea00eef-25a6-4114-927b-c8c23e18bd40");
export const shopChat = SourceId.make("0e5e4034-5624-4da1-8df9-8baf29c83742");
export const shot = AttachmentId.make("3d6f8371-6079-42cf-9e37-af275a97874b");
export const toldNote = NoteId.make("d93f207f-4073-4a8f-9bb6-543abb86b920");
export const unsectioned = TaskId.make("2fd0228b-29af-4662-bc91-bba3a90b3c55");
export const website = ProjectId.make("3597a71e-8cac-4e84-8e2d-3c9c27b68feb");

export const ana = UserId.make("u-ana");
export const ben = UserId.make("u-ben");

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

export const relayedSourceKind: SourceKind = { _tag: "relayed", date: "2027-06-01" };
export const cites = { source: { sourceId: relayedSource } };
export const citing = Story.provide(CitedSource, {
  sourceId: relayedSource,
  kind: relayedSourceKind,
});

export const anasWebsite = Project.ref(projectKey(ana, website));
export const anasShop = Project.ref(projectKey(ana, shop));
export const bensWebsite = Project.ref(projectKey(ben, website));
export const anasTaskIndex = TaskIndex.ref(ana);
export const indexed = (taskId: TaskId, projectId: ProjectId = website) =>
  new TaskIndexed({ taskId, projectId });

export const websiteCreated = new ProjectCreated({
  ...cites,
  name: "Website",
  actor: anaInClaudeCode,
});

export const storyOptions = {
  layer: NoteitHandlers.pipe(Layer.provide(memoryUploadStorage())),
  stub: [AttachmentFiles],
} as const;

export const storyStart = DateTime.makeUnsafe("2026-01-01T00:00:00.000Z");
