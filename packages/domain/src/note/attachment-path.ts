import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { InProject } from "../project/project.id.ts";
import { TaskId } from "../task/task.id.ts";
import { AttachmentId } from "./attachment.id.ts";

export const AttachmentPathPrefix = "/attachments/";

export const AttachmentRef = Schema.Struct({
  ...InProject,
  taskId: TaskId,
  attachmentId: AttachmentId,
});
export type AttachmentRef = typeof AttachmentRef.Type;
export type AttachmentScope = Omit<AttachmentRef, "attachmentId">;

export const attachmentPath = ({ spaceId, projectId, taskId, attachmentId }: AttachmentRef) =>
  AttachmentPathPrefix +
  [spaceId, projectId, taskId, attachmentId].map(encodeURIComponent).join("/");

const decodeRef = Schema.decodeUnknownOption(AttachmentRef);
const decodeSegment = Option.liftThrowable(decodeURIComponent);

export const attachmentRefOf = (pathname: string): Option.Option<AttachmentRef> => {
  if (!pathname.startsWith(AttachmentPathPrefix)) return Option.none();
  const segments = pathname.slice(AttachmentPathPrefix.length).split("/").map(decodeSegment);
  if (segments.length !== 4) return Option.none();
  return Option.all(segments).pipe(
    Option.flatMap(([spaceId, projectId, taskId, attachmentId]) =>
      decodeRef({ spaceId, projectId, taskId, attachmentId }),
    ),
  );
};
