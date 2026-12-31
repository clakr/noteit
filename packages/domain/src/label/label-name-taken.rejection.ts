import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LabelId } from "./label.id.ts";
import { LabelName } from "./label.ts";

export class LabelNameTaken extends Domain.Rejection(
  "LabelNameTaken",
  {
    name: LabelName,
    takenBy: Schema.Struct({ labelId: LabelId, name: LabelName, retired: Schema.Boolean }),
  },
  {
    description:
      "This project already has a label with this name, ignoring case: takenBy. " +
      "Use that label, bringing it back with RestoreLabel if it is retired, or pick another name.",
  },
) {}
