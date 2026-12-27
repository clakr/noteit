import { CallRejected } from "@alchemy.run/domain/Cli";
import { AgentApi } from "@noteit/domain/agent-api.api";
import type { AttachmentId } from "@noteit/domain/note/attachment.id";
import { UploadUrl } from "@noteit/domain/note/upload-url.query";
import type { ProjectId } from "@noteit/domain/project/project.id";
import * as Arr from "effect/Array";
import * as CliError from "effect/cli/CliError";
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

export const userError = (message: string) =>
  new CliError.UserError({ cause: message, userMessage: message });

export const rejected =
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

export const fieldsOf = (json: Schema.Json): Schema.JsonObject =>
  Schema.is(JsonObject)(json) ? json : { result: json };

export const inspectFiles = (paths: ReadonlyArray<string>) =>
  Effect.forEach(paths, (path) =>
    inspectFile(path).pipe(
      Effect.mapError((error) => userError(`Can't read ${path}: ${error.message}`)),
    ),
  );

export const newAttachments = (files: ReadonlyArray<LocalFile>) =>
  Effect.flatMap(SecureRandom.SecureRandom, (random) =>
    Effect.forEach(files, (file) =>
      Effect.map(random.uuidV4(), (attachmentId) => ({ attachmentId, fileName: file.fileName })),
    ),
  );

export interface CheckedFile {
  readonly attachmentId: AttachmentId;
  readonly file: LocalFile;
}

export const checkedFiles = (
  attachments: ReadonlyArray<{ readonly attachmentId: AttachmentId }>,
  files: ReadonlyArray<LocalFile>,
): ReadonlyArray<CheckedFile> =>
  Arr.zipWith(attachments, files, ({ attachmentId }, file) => ({ attachmentId, file }));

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

export const checkAndUpload = Effect.fnUntraced(function* (
  projectId: ProjectId,
  checked: ReadonlyArray<CheckedFile>,
) {
  yield* Effect.forEach(checked, ({ attachmentId, file }) => checkFile(attachmentId, file)).pipe(
    Effect.catch(rejected(UploadUrl.rpc)),
  );
  const client = yield* AgentApi.client;
  for (const { attachmentId, file } of checked) {
    const grant = yield* client
      .UploadUrl({ projectId, attachmentId, contentType: contentTypeOf(file), size: file.size })
      .pipe(Effect.catch(rejected(UploadUrl.rpc)));
    yield* upload(file, grant);
  }
});

export const shownFiles = (checked: ReadonlyArray<CheckedFile>) =>
  checked.map(({ attachmentId, file }) => ({
    attachmentId,
    fileName: file.fileName,
    contentType: contentTypeOf(file),
    size: file.size,
  }));

export const requiredFlag = (name: string, description: string) =>
  Flag.String(name).pipe(Flag.withDescription(description));

export const optionalFlag = (name: string, description: string) =>
  requiredFlag(name, description).pipe(Flag.optional);

export const fileFlag = (description: string) =>
  Flag.File("file", { mustExist: true }).pipe(Flag.withDescription(description), Flag.atLeast(1));

export const sourceFlags = {
  sourceId: requiredFlag("source-id", "The source this write came from."),
  from: optionalFlag(
    "from",
    "With --to: the first message this write came from, as an ISO-8601 UTC date-time.",
  ),
  to: optionalFlag(
    "to",
    "With --from: the last message this write came from, as an ISO-8601 UTC date-time.",
  ),
};

export const sourceOf = (flags: {
  readonly sourceId: string;
  readonly from: Option.Option<string>;
  readonly to: Option.Option<string>;
}) => ({
  sourceId: flags.sourceId,
  ...Option.match(flags.from, { onNone: () => ({}), onSome: (from) => ({ from }) }),
  ...Option.match(flags.to, { onNone: () => ({}), onSome: (to) => ({ to }) }),
});

export const randomUuidUnless = (given: Option.Option<string>) =>
  Option.match(given, {
    onSome: Effect.succeed,
    onNone: () => Effect.flatMap(SecureRandom.SecureRandom, (random) => random.uuidV4()),
  });
