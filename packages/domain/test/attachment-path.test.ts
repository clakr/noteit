import { describe, expect, it } from "@effect/vitest";
import * as Option from "effect/Option";
import { AttachmentId } from "../src/note/attachment.id.ts";
import { attachmentPath, attachmentRefOf } from "../src/note/attachment-path.ts";
import { ProjectId } from "../src/project/project.id.ts";
import { TaskId } from "../src/task/task.id.ts";
import { UserId } from "../src/user/user.id.ts";

describe("attachment path", () => {
  it("reads back the attachment it names, whatever characters its ids hold", () => {
    const ref = {
      spaceId: UserId.make("user 1"),
      projectId: ProjectId.make("p/website"),
      taskId: TaskId.make("t?home#1"),
      attachmentId: AttachmentId.make("a-100%.png"),
    };
    expect(attachmentRefOf(attachmentPath(ref))).toEqual(Option.some(ref));
  });

  it("names nothing for a path with missing, extra, empty or malformed segments", () => {
    for (const path of [
      "/attachments/u/p/a",
      "/attachments/u/p/t/a/b",
      "/attachments/u/p//a",
      "/attachments/u/p/t/%E0%A4%A",
      "/mcp/u/p/t/a",
    ]) {
      expect(attachmentRefOf(path), path).toEqual(Option.none());
    }
  });
});
