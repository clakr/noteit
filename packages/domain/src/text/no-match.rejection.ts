import * as Domain from "@alchemy.run/domain";

export class NoMatch extends Domain.Rejection(
  "NoMatch",
  {},
  {
    description:
      "find isn't in the text. Matching is exact and case-sensitive. Re-read the text (TaskContext for a description, TaskNotes for a note) and copy find from it exactly.",
  },
) {}
