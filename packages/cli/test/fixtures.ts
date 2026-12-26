import { AttachmentId } from "@noteit/domain/note/attachment.id";
import { NoteId } from "@noteit/domain/note/note.id";
import { PersonId } from "@noteit/domain/people/person.id";
import { ProjectId } from "@noteit/domain/project/project.id";
import { SectionId } from "@noteit/domain/project/section.id";
import { SourceId } from "@noteit/domain/source/source.id";
import { TaskId } from "@noteit/domain/task/task.id";

export const attachment1 = AttachmentId.make("1f1d377c-f4fd-4110-9e49-850bf06ffc9a");
export const note1 = NoteId.make("8b1a822b-d9f4-42a9-9c2f-6bdf3f12c25e");
export const note2 = NoteId.make("3405b301-2f16-47e9-b7d4-5d108cd8f0c9");
export const person1 = PersonId.make("07e3eeac-2b85-4dfe-8a38-d9f139967a6a");
export const design = SectionId.make("d9e579c8-039d-4271-b778-817aeaf3a418");
export const sessionSource = SourceId.make("32ea8a5c-b768-4a75-8e84-5abdc38883ba");
export const source1 = SourceId.make("0273b7a2-b745-43b9-b5f5-02d22bf75920");
export const source2 = SourceId.make("7fe081ee-b7b7-4884-b419-f385cd378d84");
export const task1 = TaskId.make("371232f6-85a3-427c-865c-afee7ce2342b");
export const task2 = TaskId.make("c105ec57-36b2-43c3-b360-54e54b4db11a");
export const website = ProjectId.make("58d74462-61c2-4d9f-b436-9af97260a478");
