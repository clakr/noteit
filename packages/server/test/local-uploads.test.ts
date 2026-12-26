import { describe, expect, it } from "@effect/vitest";
import { RuntimeContext } from "alchemy/RuntimeContext";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";
import { generateSigningKey, localUploadsOn } from "../src/local-uploads.ts";
import { project1, project2, shotAttachment } from "./fixtures.ts";

const key = `pending/u-ana/${project1}/${shotAttachment}`;
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const grant = { key, contentType: "image/png", size: png.byteLength, expiresInSeconds: 900 };

const localBucket = Effect.gen(function* () {
  const stored = new Map<string, { bytes: Uint8Array; contentType: string }>();
  const uploads = localUploadsOn({
    signingKey: yield* generateSigningKey,
    origin: Effect.succeed("http://localhost:1337"),
    bucket: {
      put: (key, value, { httpMetadata }) =>
        Effect.sync(() => {
          stored.set(key, { bytes: new Uint8Array(value), contentType: httpMetadata.contentType });
        }),
    },
  });
  return { uploads, stored };
});

const put = (url: string, body: Uint8Array<ArrayBuffer>, contentType = "image/png") =>
  new Request(url, { method: "PUT", headers: { "content-type": contentType }, body });

const inWorker = Effect.provideService(RuntimeContext, {
  Type: "test",
  id: "test",
  env: {},
  get: () => Effect.undefined,
  set: (id) => Effect.succeed(id),
});

describe("local upload URLs", () => {
  it.effect("point at the local Worker", () =>
    Effect.gen(function* () {
      const { uploads } = yield* localBucket;
      const url = new URL(yield* uploads.sign(grant));
      expect(url.origin).toBe("http://localhost:1337");
      expect(url.pathname).toBe(`/local-upload/${key}`);
    }).pipe(inWorker),
  );

  it.effect("store the signed bytes under the pending key, with their content type", () =>
    Effect.gen(function* () {
      const { uploads, stored } = yield* localBucket;
      const response = yield* uploads.receive(put(yield* uploads.sign(grant), png));
      expect(response.status).toBe(200);
      expect(stored.get(key)).toEqual({ bytes: png, contentType: "image/png" });
    }).pipe(inWorker),
  );

  it.effect("refuse a file of another size", () =>
    Effect.gen(function* () {
      const { uploads, stored } = yield* localBucket;
      const response = yield* uploads.receive(
        put(yield* uploads.sign(grant), new Uint8Array([...png, 0])),
      );
      expect(response.status).toBe(403);
      expect(stored.size).toBe(0);
    }).pipe(inWorker),
  );

  it.effect("refuse another content type", () =>
    Effect.gen(function* () {
      const { uploads, stored } = yield* localBucket;
      const response = yield* uploads.receive(put(yield* uploads.sign(grant), png, "image/jpeg"));
      expect(response.status).toBe(403);
      expect(stored.size).toBe(0);
    }).pipe(inWorker),
  );

  it.effect("refuse an upload after 15 minutes", () =>
    Effect.gen(function* () {
      const { uploads, stored } = yield* localBucket;
      const url = yield* uploads.sign(grant);
      yield* TestClock.adjust("15 minutes");
      const response = yield* uploads.receive(put(url, png));
      expect(response.status).toBe(403);
      expect(yield* Effect.promise(() => response.text())).toContain("expired");
      expect(stored.size).toBe(0);
    }).pipe(inWorker),
  );

  it.effect("refuse a URL changed to another key, size, type or expiry", () =>
    Effect.gen(function* () {
      const { uploads, stored } = yield* localBucket;
      const url = yield* uploads.sign(grant);
      const tampered = [
        url.replace(project1, project2),
        url.replace(`size=${png.byteLength}`, "size=9"),
        url.replace("content-type=image%2Fpng", "content-type=image%2Fgif"),
        url.replace(/expires=\d+/, "expires=99999999999"),
        url.replace(/signature=[^&]+/, "signature=AAAA"),
      ];
      const statuses = yield* Effect.forEach(tampered, (changed) =>
        uploads.receive(put(changed, png)).pipe(Effect.map((response) => response.status)),
      );
      expect(statuses).toEqual([403, 403, 403, 403, 403]);
      expect(stored.size).toBe(0);
    }).pipe(inWorker),
  );

  it.effect("refuse a URL signed by another Worker", () =>
    Effect.gen(function* () {
      const signer = yield* localBucket;
      const receiver = yield* localBucket;
      const response = yield* receiver.uploads.receive(put(yield* signer.uploads.sign(grant), png));
      expect(response.status).toBe(403);
    }).pipe(inWorker),
  );
});
