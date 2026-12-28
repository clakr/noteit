import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export const Resolution = Schema.Literals(["done", "notPlanned"]);
export type Resolution = typeof Resolution.Type;

export const RecordedResolution = Resolution.pipe(
  Schema.withDecodingDefaultKey(Effect.succeed("done" as const)),
);
