import { describe, expect, it } from "@effect/vitest";
import { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import { attachmentFilesOn } from "../src/r2-attachments.ts";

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
