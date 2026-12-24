import * as Schema from "effect/Schema";

export const ReadSpan = {
  from: Schema.DateTimeUtc,
  to: Schema.DateTimeUtc,
};
