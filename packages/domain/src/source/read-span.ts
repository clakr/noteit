import * as Schema from "effect/Schema";

export const ReadSpan = {
  from: Schema.DateTimeUtc.annotate({
    description:
      "Where the read started, as an ISO-8601 UTC date-time such as 2027-06-01T09:00:00Z.",
  }),
  to: Schema.DateTimeUtc.annotate({
    description:
      "The time of the last message actually seen, as an ISO-8601 UTC date-time. For a read that found nothing new, the time read up to.",
  }),
};
