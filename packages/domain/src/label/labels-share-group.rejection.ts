import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LabelGroup, LabelName } from "./label.ts";

export class LabelsShareGroup extends Domain.Rejection(
  "LabelsShareGroup",
  { group: LabelGroup, labels: Schema.Array(LabelName) },
  {
    description:
      "The labels listed are all from this group, and a task can have only one label from a group. Send one of them.",
  },
) {}
