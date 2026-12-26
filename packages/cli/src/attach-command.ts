import { CallRejected } from "@alchemy.run/domain/Cli";
import { AgentApi } from "@noteit/domain/agent-api.api";
import { AddNote } from "@noteit/domain/note/add-note.command";
import { AttachFiles } from "@noteit/domain/note/attach-files.command";
import { UploadUrl } from "@noteit/domain/note/upload-url.query";
import * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Rpc from "effect/rpc/Rpc";
import type * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import * as SchemaAST from "effect/SchemaAST";
import { checkFile, contentTypeOf, inspectFile, type LocalFile } from "./local-file.ts";

const JsonObject = Schema.Record(Schema.String, Schema.Json);

const userError = (message: string) =>
  new CliError.UserError({ cause: message, userMessage: message });

const rejected =
  (rpc: Rpc.Any) =>
  (error: unknown): Effect.Effect<never, CallRejected | CliError.UserError> => {
    const schemas: ReadonlyArray<unknown> = Rpc.isRpc(rpc)
      ? [rpc.errorSchema, ...Array.from(rpc.middlewares, (m: RpcMiddleware.AnyService) => m.error)]
      : [];
    const schema = schemas
      .filter(
        (s): s is Schema.Codec<unknown, unknown> => Schema.isSchema(s) && !SchemaAST.isNever(s.ast),
      )
      .find((s) => Schema.is(s)(error));
    if (schema === undefined)
      return Effect.fail(
        userError(
          `${rpc._tag} did not reach the Api: ${Predicate.hasProperty(error, "message") ? String(error.message) : String(error)}`,
        ),
      );
    return Schema.encodeUnknownEffect(Schema.toCodecJson(schema))(error).pipe(
      Effect.orDie,
      Effect.tap((wire) => Console.error(JSON.stringify(wire, null, 2))),
      Effect.flatMap((wire) => Effect.fail(new CallRejected({ rpc: rpc._tag, error: wire }))),
    );
  };

const fieldsOf = (json: Schema.Json): Schema.JsonObject =>
  Schema.is(JsonObject)(json) ? json : { result: json };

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

const upload = Effect.fnUntraced(function* (
  file: LocalFile,
  grant: { readonly url: string; readonly headers: Readonly<Record<string, string>> },
) {
  const fs = yield* FileSystem.FileSystem;
  const http = yield* HttpClient.HttpClient;
  const bytes = yield* fs
    .readFile(file.path)
    .pipe(Effect.mapError((error) => userError(`Can't read ${file.path}: ${error.message}`)));
  const response = yield* http
    .execute(
      HttpClientRequest.put(grant.url).pipe(
        HttpClientRequest.bodyUint8Array(bytes, grant.headers["content-type"]),
        HttpClientRequest.setHeaders(grant.headers),
      ),
    )
    .pipe(
      Effect.provideService(HttpClient.TracerPropagationEnabled, false),
      Effect.mapError(() =>
        userError(`Uploading ${file.fileName} failed: the upload URL could not be reached.`),
      ),
    );
  if (response.status < 200 || response.status >= 300)
    return yield* userError(
      `Uploading ${file.fileName} failed: storage answered with status ${response.status}.`,
    );
});

const attach = Effect.fn("attach")(function* (request: AttachRequest) {
  const files = yield* Effect.forEach(request.files, (path) =>
    inspectFile(path).pipe(
      Effect.mapError((error) => userError(`Can't read ${path}: ${error.message}`)),
    ),
  );
  const random = yield* SecureRandom.SecureRandom;
  const attachments = yield* Effect.forEach(files, (file) =>
    Effect.map(random.uuidV4(), (attachmentId) => ({ attachmentId, fileName: file.fileName })),
  );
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
  const { spaceId, projectId } = write.payload.input;
  const checked = (write.payload.input.attachments ?? []).map(({ attachmentId }, i) => ({
    attachmentId,
    file: files[i]!,
  }));
  yield* Effect.forEach(checked, ({ attachmentId, file }) => checkFile(attachmentId, file)).pipe(
    Effect.catch(rejected(UploadUrl.rpc)),
  );

  const client = yield* AgentApi.client;
  for (const { attachmentId, file } of checked) {
    const grant = yield* client
      .UploadUrl({
        spaceId,
        projectId,
        attachmentId,
        contentType: contentTypeOf(file),
        size: file.size,
      })
      .pipe(Effect.catch(rejected(UploadUrl.rpc)));
    yield* upload(file, grant);
  }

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
    attachments: checked.map(({ attachmentId, file }) => ({
      attachmentId,
      fileName: file.fileName,
      contentType: contentTypeOf(file),
      size: file.size,
    })),
  };
  yield* Console.log(JSON.stringify(out, null, 2));
}, Effect.scoped);

const id = (name: string, description: string) =>
  Flag.String(name).pipe(Flag.withDescription(description));

const optional = (name: string, description: string) => id(name, description).pipe(Flag.optional);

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
    return Option.match(flags.newNoteId, {
      onSome: Effect.succeed,
      onNone: () => Effect.flatMap(SecureRandom.SecureRandom, (random) => random.uuidV4()),
    }).pipe(Effect.map((noteId): Target => ({ _tag: "NewNote", noteId, body })));
  }
  return Effect.fail(
    userError("Pass --note-id to attach to an existing note, or --body to write a new one."),
  );
};

export const attachCommand = Command.make(
  "attach",
  {
    spaceId: id("space-id", "Your userId, from WhoAmI."),
    projectId: id("project-id", "The project the task is in."),
    taskId: id("task-id", "The task to attach the files to."),
    files: Flag.File("file", { mustExist: true }).pipe(
      Flag.withDescription(
        "A local image (PNG, JPEG, GIF, WebP) or PDF of at most 25 MB. Repeat it for more files.",
      ),
      Flag.atLeast(1),
    ),
    noteId: optional("note-id", "An existing note to attach the files to (AttachFiles)."),
    body: optional("body", "The Markdown of a new note to attach the files to (AddNote)."),
    newNoteId: optional("new-note-id", "The id of the new note, with --body. A UUID by default."),
    sourceId: id("source-id", "The source this write came from."),
    from: optional(
      "from",
      "With --to: the first message this write came from, as an ISO-8601 UTC date-time.",
    ),
    to: optional(
      "to",
      "With --from: the last message this write came from, as an ISO-8601 UTC date-time.",
    ),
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
        source: {
          sourceId: flags.sourceId,
          ...Option.match(flags.from, { onNone: () => ({}), onSome: (from) => ({ from }) }),
          ...Option.match(flags.to, { onNone: () => ({}), onSome: (to) => ({ to }) }),
        },
      });
    }),
).pipe(
  Command.withDescription(
    "Upload local files and attach them to a note in one step: to an existing note with --note-id, or to a new one with --body. Checks each file's type and size first, and never prints the upload URL.",
  ),
);
