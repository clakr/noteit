import { AgentApi } from "@noteit/domain/agent-api.api";
import { AddReference } from "@noteit/domain/reference/add-reference.command";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import {
  checkAndUpload,
  checkedFiles,
  fieldsOf,
  fileFlag,
  inspectFiles,
  newAttachments,
  optionalFlag,
  randomUuidUnless,
  rejected,
  requiredFlag,
  shownFiles,
  sourceFlags,
  sourceOf,
  userError,
} from "./upload-files.ts";

const decodeAddReference = Schema.decodeUnknownEffect(
  Schema.toCodecJson(AddReference.rpc.payloadSchema),
);
const encodeAddReferenceResult = Schema.encodeUnknownEffect(
  Schema.toCodecJson(AddReference.rpc.successSchema),
);

const valueOf = <K extends string>(key: K, value: Option.Option<string>) =>
  Option.match(value, { onNone: () => ({}), onSome: (given) => ({ [key]: given }) });

export const referenceCommand = Command.make(
  "reference",
  {
    spaceId: requiredFlag("space-id", "Your userId, from WhoAmI."),
    projectId: requiredFlag("project-id", "The project the task is in."),
    taskId: requiredFlag("task-id", "The task the reference is for."),
    title: requiredFlag("title", "What the material is, such as the brand's about page."),
    url: optionalFlag("url", "A link to the material."),
    body: optionalFlag("body", "Markdown about the material, which may copy its exact words."),
    files: fileFlag(
      "A local image (PNG, JPEG, GIF, WebP) or PDF of at most 25 MB that the work drew on. Repeat it for more files.",
    ),
    referenceId: optionalFlag("reference-id", "The new reference's id. A UUID by default."),
    ...sourceFlags,
  },
  (flags) =>
    Effect.gen(function* () {
      const referenceId = yield* randomUuidUnless(flags.referenceId);
      const files = yield* inspectFiles(flags.files);
      const payload = yield* decodeAddReference({
        input: {
          spaceId: flags.spaceId,
          projectId: flags.projectId,
          taskId: flags.taskId,
          referenceId,
          title: flags.title,
          ...valueOf("url", flags.url),
          ...valueOf("body", flags.body),
          files: yield* newAttachments(files),
          source: sourceOf(flags),
        },
      }).pipe(
        Effect.mapError((error) => userError(`Invalid input for reference: ${error.message}`)),
      );
      const checked = checkedFiles(payload.input.files ?? [], files);
      yield* checkAndUpload(payload.input.projectId, checked);

      const client = yield* AgentApi.client;
      const result = yield* client.AddReference(payload.input).pipe(
        Effect.catch(rejected(AddReference.rpc)),
        Effect.flatMap((success) => encodeAddReferenceResult(success).pipe(Effect.orDie)),
      );
      const out = { ...fieldsOf(result), referenceId, files: shownFiles(checked) };
      yield* Console.log(JSON.stringify(out, null, 2));
    }).pipe(Effect.scoped),
).pipe(
  Command.withDescription(
    "Upload local files and add them to a task as a new reference, with its title and an optional link and body, in one step (AddReference). Checks each file's type and size first, and never prints the upload URL.",
  ),
);
