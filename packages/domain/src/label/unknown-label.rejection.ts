import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import { Label } from "./label.ts";

export class UnknownLabel extends Domain.Rejection(
  "UnknownLabel",
  {
    label: Schema.String,
    labels: Schema.Array(Label.mapFields(Struct.pick(["name", "description", "retired"]))),
  },
  {
    description:
      "This project has no label with this name. labels lists the ones it has: send one of those names, " +
      "but not a retired one to add it. Using a name never creates a label.",
  },
) {}
