import { describe, expect, it } from "@effect/vitest";
import { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import { LocalUploads } from "../src/local-uploads.ts";
import { attachmentFilesOn, uploadStorageOn } from "../src/r2-attachments.ts";

const emptyBucket = () => {
  const deleted: Array<string | Array<string>> = [];
  const bucket = {
    get: () => Effect.succeed(null),
    put: () => Effect.die("nothing to copy"),
    delete: (keys: string | Array<string>) =>
      Effect.sync(() => {
        deleted.push(keys);
      }),
  };
  return { files: attachmentFilesOn(bucket), deleted };
};

const inWorker = Effect.provideService(RuntimeContext, {
  Type: "test",
  id: "test",
  env: {},
  get: () => Effect.undefined,
  set: (id) => Effect.succeed(id),
});

describe("R2 attachment files", () => {
  it.effect(
    "moves nothing when the upload is already gone, so a redelivered move is harmless",
    () =>
      Effect.gen(function* () {
        const { files, deleted } = emptyBucket();
        yield* files.move({ from: "pending/u/p/a", to: "u/p/a" });
        yield* files.move({ from: "pending/u/p/a", to: "u/p/a" });
        expect(deleted).toEqual([]);
      }).pipe(inWorker),
  );

  it.effect("removes keys that hold nothing", () =>
    Effect.gen(function* () {
      const { files, deleted } = emptyBucket();
      yield* files.remove({ keys: ["u/p/a", "pending/u/p/a"] });
      expect(deleted).toEqual([["u/p/a", "pending/u/p/a"]]);
    }).pipe(inWorker),
  );
});

const storageFor = (bucketName: string) =>
  uploadStorageOn({
    bucket: { head: () => Effect.succeed(null), delete: () => Effect.void },
    bucketName: Effect.succeed(bucketName),
    accountId: Effect.succeed("account"),
    accessKeyId: "key-id",
    secretAccessKey: Redacted.make("secret"),
    localUploads: LocalUploads.of({
      sign: ({ key }) => Effect.succeed(`http://localhost:1337/local-upload/${key}`),
      receive: () => Effect.die("not called"),
    }),
  });

const grant = {
  key: "pending/u/p/a",
  contentType: "image/png",
  size: 1234,
  expiresInSeconds: 900,
};

describe("R2 upload storage", () => {
  it.effect("presigns a deployed bucket's uploads on R2, pinning type and size", () =>
    Effect.gen(function* () {
      const url = new URL(yield* storageFor("attachments").presignUpload(grant));
      expect(`${url.origin}${url.pathname}`).toBe(
        "https://account.r2.cloudflarestorage.com/attachments/pending/u/p/a",
      );
      expect(url.searchParams.get("X-Amz-Expires")).toBe("900");
      expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host");
      expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    }).pipe(inWorker),
  );

  it.effect("hands out a local upload URL for a bucket emulated by alchemy dev", () =>
    Effect.gen(function* () {
      expect(yield* storageFor("dev:bucket").presignUpload(grant)).toBe(
        "http://localhost:1337/local-upload/pending/u/p/a",
      );
    }).pipe(inWorker),
  );
});
