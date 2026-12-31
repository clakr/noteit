import * as Domain from "@alchemy.run/domain";
import { LabelId } from "./label.id.ts";

export class NoSuchLabel extends Domain.Rejection(
  "NoSuchLabel",
  { labelId: LabelId },
  {
    description:
      "This project has no label with this labelId. Find the project's labels with ProjectOutline, or create it with CreateLabel.",
  },
) {}
