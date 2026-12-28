import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export const Resolution = Schema.Literals(["done", "notPlanned"]);
export type Resolution = typeof Resolution.Type;

export const DefaultResolution: Resolution = "done";

export const RecordedResolution = Resolution.pipe(
  Schema.withDecodingDefaultKey(Effect.succeed(DefaultResolution)),
);
