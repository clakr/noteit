import * as Schema from "effect/Schema";

export const ReadSpan = {
  from: Schema.DateTimeUtc.annotateKey({
    description:
      "Where the read started, as an ISO-8601 UTC date-time such as 2027-06-01T09:00:00Z.",
  }),
  to: Schema.DateTimeUtc.annotateKey({
    description:
      "The last message you actually saw, as an ISO-8601 UTC date-time; read topic sources.",
  }),
};
