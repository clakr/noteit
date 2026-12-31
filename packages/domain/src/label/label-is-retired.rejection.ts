import * as Domain from "@alchemy.run/domain";
import { LabelName } from "./label.ts";

export class LabelIsRetired extends Domain.Rejection(
  "LabelIsRetired",
  { label: LabelName },
  {
    description:
      "This label is retired, so it can't be added to more tasks. Pick another label, or bring it back with RestoreLabel.",
  },
) {}
