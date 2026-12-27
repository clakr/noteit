import { AgentApi } from "@noteit/domain/agent-api.api";
import { AddNote } from "@noteit/domain/note/add-note.command";
import { AttachFiles } from "@noteit/domain/note/attach-files.command";
import type * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import type * as SecureRandom from "effect/crypto/SecureRandom";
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

type Target =
  | { readonly _tag: "ExistingNote"; readonly noteId: string }
  | { readonly _tag: "NewNote"; readonly noteId: string; readonly body: string };

interface AttachRequest {
  readonly spaceId: string;
  readonly projectId: string;
  readonly taskId: string;
  readonly files: ReadonlyArray<string>;
  readonly target: Target;
  readonly source: {
    readonly sourceId: string;
    readonly from?: string | undefined;
    readonly to?: string | undefined;
  };
}

const decodeAddNote = Schema.decodeUnknownEffect(Schema.toCodecJson(AddNote.rpc.payloadSchema));
const decodeAttachFiles = Schema.decodeUnknownEffect(
  Schema.toCodecJson(AttachFiles.rpc.payloadSchema),
);
const encodeAddNoteResult = Schema.encodeUnknownEffect(
  Schema.toCodecJson(AddNote.rpc.successSchema),
);
const encodeAttachFilesResult = Schema.encodeUnknownEffect(
  Schema.toCodecJson(AttachFiles.rpc.successSchema),
);

const invalidInput = (error: Schema.SchemaError) =>
  userError(`Invalid input for attach: ${error.message}`);

const attach = Effect.fn("attach")(function* (request: AttachRequest) {
  const files = yield* inspectFiles(request.files);
  const attachments = yield* newAttachments(files);
  const input = {
    spaceId: request.spaceId,
    projectId: request.projectId,
    taskId: request.taskId,
    noteId: request.target.noteId,
    attachments,
    source: request.source,
  };
  const write =
    request.target._tag === "NewNote"
      ? yield* decodeAddNote({ input: { ...input, body: request.target.body } }).pipe(
          Effect.mapError(invalidInput),
          Effect.map((payload) => ({ _tag: "AddNote" as const, payload })),
        )
      : yield* decodeAttachFiles({ input }).pipe(
          Effect.mapError(invalidInput),
          Effect.map((payload) => ({ _tag: "AttachFiles" as const, payload })),
        );
  const checked = checkedFiles(write.payload.input.attachments ?? [], files);
  yield* checkAndUpload(write.payload.input.projectId, checked);

  const client = yield* AgentApi.client;
  const result =
    write._tag === "AddNote"
      ? yield* client.AddNote(write.payload.input).pipe(
          Effect.catch(rejected(AddNote.rpc)),
          Effect.flatMap((success) => encodeAddNoteResult(success).pipe(Effect.orDie)),
        )
      : yield* client.AttachFiles(write.payload.input).pipe(
          Effect.catch(rejected(AttachFiles.rpc)),
          Effect.flatMap((success) => encodeAttachFilesResult(success).pipe(Effect.orDie)),
        );
  const out = {
    ...fieldsOf(result),
    noteId: request.target.noteId,
    attachments: shownFiles(checked),
  };
  yield* Console.log(JSON.stringify(out, null, 2));
}, Effect.scoped);

const targetOf = (flags: {
  readonly noteId: Option.Option<string>;
  readonly body: Option.Option<string>;
  readonly newNoteId: Option.Option<string>;
}): Effect.Effect<Target, CliError.UserError, SecureRandom.SecureRandom> => {
  if (Option.isSome(flags.noteId) && Option.isSome(flags.body))
    return Effect.fail(userError("Pass either --note-id or --body, not both."));
  if (Option.isSome(flags.newNoteId) && Option.isNone(flags.body))
    return Effect.fail(userError("--new-note-id needs --body: it names the note --body creates."));
  if (Option.isSome(flags.noteId))
    return Effect.succeed({ _tag: "ExistingNote", noteId: flags.noteId.value });
  if (Option.isSome(flags.body)) {
    const body = flags.body.value;
    return randomUuidUnless(flags.newNoteId).pipe(
      Effect.map((noteId): Target => ({ _tag: "NewNote", noteId, body })),
    );
  }
  return Effect.fail(
    userError("Pass --note-id to attach to an existing note, or --body to write a new one."),
  );
};

export const attachCommand = Command.make(
  "attach",
  {
    spaceId: requiredFlag("space-id", "Your userId, from WhoAmI."),
    projectId: requiredFlag("project-id", "The project the task is in."),
    taskId: requiredFlag("task-id", "The task to attach the files to."),
    files: fileFlag(
      "A local image (PNG, JPEG, GIF, WebP) or PDF of at most 25 MB. Repeat it for more files.",
    ),
    noteId: optionalFlag("note-id", "An existing note to attach the files to (AttachFiles)."),
    body: optionalFlag("body", "The Markdown of a new note to attach the files to (AddNote)."),
    newNoteId: optionalFlag(
      "new-note-id",
      "The id of the new note, with --body. A UUID by default.",
    ),
    ...sourceFlags,
  },
  (flags) =>
    Effect.gen(function* () {
      const target = yield* targetOf(flags);
      yield* attach({
        spaceId: flags.spaceId,
        projectId: flags.projectId,
        taskId: flags.taskId,
        files: flags.files,
        target,
        source: sourceOf(flags),
      });
    }),
).pipe(
  Command.withDescription(
    "Upload local files and attach them to a note in one step: to an existing note with --note-id, or to a new one with --body. Checks each file's type and size first, and never prints the upload URL.",
  ),
);
