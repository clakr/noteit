import * as Domain from "@alchemy.run/domain";
import { kebab } from "@alchemy.run/domain/Cli";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect } from "@effect/vitest";
import { AgentApi } from "@noteit/domain/agent-api.api";
import { MaxUploadBytes } from "@noteit/domain/note/upload-rules";
import {
  memoryUploadStorageOf,
  type StoredFile,
  UploadStorage,
} from "@noteit/domain/note/upload-storage";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Layer from "effect/Layer";
import { apiCommand } from "../src/api-command.ts";
import { actor, world } from "./world.ts";
import { sessionSource, task1, website } from "./fixtures.ts";

export const png = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6,
]);
export const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF\n");
const text = new TextEncoder().encode("not an image\n");

export const at = { spaceId: actor.userId, projectId: website };
export const source = { sourceId: sessionSource };

export const firstUuid = "01010101-0101-4101-8101-010101010101";
export const secondUuid = "02020202-0202-4202-8202-020202020202";

const countingRandom = () => {
  let draws = 0;
  return Layer.succeed(
    SecureRandom.SecureRandom,
    SecureRandom.make((size) => new Uint8Array(size).fill(++draws)),
  );
};

interface Put {
  readonly key: string;
  readonly headers: Readonly<Record<string, string>>;
}

export const harness = (options: { readonly putStatus?: number } = {}) => {
  const stored = new Map<string, StoredFile>();
  const presigned: Array<string> = [];
  const puts: Array<Put> = [];
  const memory = memoryUploadStorageOf(stored);
  const storage = Layer.succeed(
    UploadStorage,
    UploadStorage.of({
      ...memory,
      presignUpload: (grant) =>
        Effect.sync(() => presigned.push(grant.key)).pipe(
          Effect.andThen(memory.presignUpload(grant)),
        ),
    }),
  );
  const fakeR2 = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, url) =>
      Effect.sync(() => {
        const key = url.host + url.pathname;
        puts.push({ key, headers: request.headers });
        const status = options.putStatus ?? 200;
        if (status === 200 && request.body._tag === "Uint8Array")
          stored.set(key, {
            size: request.body.body.length,
            contentType: request.headers["content-type"] ?? null,
          });
        return HttpClientResponse.fromWeb(request, new Response(null, { status }));
      }),
    ),
  );
  const layer = Layer.mergeAll(Domain.protocolInProcess(AgentApi), fakeR2, countingRandom()).pipe(
    Layer.provideMerge(world(storage)),
    Layer.provideMerge(NodeServices.layer),
  );
  return { presigned, puts, layer };
};

export const captured = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const stdout: Array<string> = [];
    const stderr: Array<string> = [];
    const exit = yield* effect.pipe(
      Effect.provideService(Console.Console, {
        ...console,
        log: (text: string) => void stdout.push(text),
        error: (text: string) => void stderr.push(text),
      }),
      Effect.exit,
    );
    return { exit, stdout, stderr };
  });

export const api = (call: string, input: object) =>
  captured(
    Command.runWith(apiCommand, { version: "0.0.0" })([
      kebab(call),
      "--json",
      JSON.stringify({ input, consistency: "strong" }),
    ]),
  ).pipe(
    Effect.map(({ exit, stdout, stderr }) => {
      expect(exit, stderr.join("\n")).toEqual(Exit.void);
      return JSON.parse(stdout.join("\n"));
    }),
  );

export const setUpTask = Effect.gen(function* () {
  yield* api("CreateSource", {
    spaceId: actor.userId,
    sourceId: source.sourceId,
    name: "This session",
    kind: { _tag: "session", harness: "<harness>", sessionId: "<session id>" },
  });
  yield* api("CreateProject", { ...at, name: "Website", source });
  yield* api("CreateTask", { ...at, taskId: task1, title: "Homepage", source });
  const fs = yield* FileSystem.FileSystem;
  const dir = yield* fs.makeTempDirectoryScoped();
  const file = (name: string, content: Uint8Array, size?: number) =>
    Effect.gen(function* () {
      const path = `${dir}/${name}`;
      yield* fs.writeFile(path, content);
      if (size !== undefined) yield* fs.truncate(path, size);
      return path;
    });
  return {
    png: yield* file("shot.png", png),
    pdf: yield* file("quote.pdf", pdf),
    text: yield* file("notes.png", text),
    big: yield* file("huge.png", png, MaxUploadBytes + 1),
  };
});

export const common = [
  "--space-id",
  actor.userId,
  "--project-id",
  at.projectId,
  "--task-id",
  task1,
  "--source-id",
  source.sourceId,
];
