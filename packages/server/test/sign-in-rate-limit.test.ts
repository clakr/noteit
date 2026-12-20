import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { admittedOrFailOpen } from "../src/sign-in-rate-limit.ts";

describe("sign-in rate limit", () => {
  it.effect("admits or refuses as the limiter says", () =>
    Effect.gen(function* () {
      expect(yield* admittedOrFailOpen(Effect.succeed({ success: true }))).toBe(true);
      expect(yield* admittedOrFailOpen(Effect.succeed({ success: false }))).toBe(false);
    }),
  );

  it.effect("admits the request when the limiter fails", () =>
    Effect.gen(function* () {
      expect(yield* admittedOrFailOpen(Effect.fail("limiter down"))).toBe(true);
    }),
  );
});
