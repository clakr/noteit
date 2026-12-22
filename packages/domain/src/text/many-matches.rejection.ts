import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class ManyMatches extends Domain.Rejection(
  "ManyMatches",
  { matches: Schema.Int },
  {
    description:
      "find appears more than once in the text; matches says how many times. Make find longer, with text around it, so it matches only once, or set replaceAll: true to replace every match.",
  },
) {}
