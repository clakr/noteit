import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { Project } from "../project/project.aggregate.ts";
import { InProject, projectKey } from "../project/project.id.ts";
import { checkProjectAccess } from "../project/project-access.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { AttachmentAlreadyExists } from "./attachment-already-exists.rejection.ts";
import { AttachmentId } from "./attachment.id.ts";
import { UnsupportedFileType } from "./unsupported-file-type.rejection.ts";
import { attachmentKey, UploadStorage } from "./upload-storage.ts";
import { checkUpload, ContentType, FileSize, UploadUrlLifetime } from "./upload-rules.ts";
import { UploadTooLarge } from "./upload-too-large.rejection.ts";

export const UploadUrlResult = Schema.Struct({
  attachmentId: AttachmentId,
  /** Where to PUT the file. */
  url: Schema.String,
  method: Schema.Literal("PUT"),
  /** The headers the PUT must send, exactly as given. */
  headers: Schema.Struct({ "content-type": Schema.String, "content-length": Schema.String }),
  expiresAt: Schema.DateTimeUtc,
});

export class UploadUrl extends Domain.Query(
  "UploadUrl",
  {
    input: { ...InProject, attachmentId: AttachmentId, contentType: ContentType, size: FileSize },
    success: UploadUrlResult,
    middleware: [Session],
    rejects: [
      NoAccess,
      NoSuchProject,
      UploadTooLarge,
      UnsupportedFileType,
      AttachmentAlreadyExists,
    ],
  },
  {
    description: toolDescription(
      "A presigned URL to upload one file for an attachment, an image or a PDF of at most 25 MB. " +
        "PUT the file's bytes to url with exactly the headers given, before expiresAt (15 minutes), " +
        'such as curl -X PUT -H "content-type: <type>" --data-binary @<file> "<url>". ' +
        "Then attach it to a note with AddNote or AttachFiles, under the same attachmentId.",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        attachmentId: "<new id>",
        contentType: "image/png",
        size: 123456,
      },
    ),
  },
) {}

export const UploadUrlLive = UploadUrl.toLayer(
  Effect.gen(function* () {
    const projects = yield* Project;
    const storage = yield* UploadStorage;
    return Effect.fn(function* ({ spaceId, projectId, attachmentId, contentType, size }) {
      yield* checkProjectAccess(spaceId);
      const project = yield* projects.get(projectKey(spaceId, projectId));
      if (project._tag !== "Active") return yield* new NoSuchProject({ projectId });
      yield* checkUpload({ attachmentId, contentType, size });
      const used = project.tasks.some((task) =>
        task.notes.some((note) => note.attachments.some((a) => a.attachmentId === attachmentId)),
      );
      if (used) return yield* new AttachmentAlreadyExists({ attachmentId });
      const expiresInSeconds = Duration.toSeconds(UploadUrlLifetime);
      const url = yield* storage.presignUpload({
        key: attachmentKey(spaceId, projectId, attachmentId),
        contentType,
        size,
        expiresInSeconds,
      });
      const now = yield* DateTime.now;
      return {
        attachmentId,
        url,
        method: "PUT" as const,
        headers: { "content-type": contentType, "content-length": String(size) },
        expiresAt: DateTime.addDuration(now, UploadUrlLifetime),
      };
    });
  }),
);
