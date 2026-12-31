import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { LabelGroupConflict } from "./label-group-conflict.rejection.ts";
import { LabelNameTaken } from "./label-name-taken.rejection.ts";
import { LabelId } from "./label.id.ts";
import {
  LabelColour,
  LabelDescription,
  LabelGroup,
  LabelName,
  optionalColourPlaceholder,
} from "./label.ts";
import { NoSuchLabel } from "./no-such-label.rejection.ts";

export class LabelEdited extends Domain.Event("LabelEdited", {
  labelId: LabelId,
  name: Schema.optionalKey(LabelName),
  description: Schema.optionalKey(LabelDescription),
  colour: Schema.optionalKey(LabelColour),
  group: Schema.optionalKey(Schema.NullOr(LabelGroup)),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class EditLabel extends Domain.Command(
  "EditLabel",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      labelId: LabelId,
      name: Schema.optionalKey(LabelName),
      description: Schema.optionalKey(LabelDescription).annotateKey({
        description: "When to use the label.",
      }),
      colour: Schema.optionalKey(LabelColour),
      group: Schema.optionalKey(Schema.NullOr(LabelGroup)).annotateKey({
        description: "The label's new group, or null to take it out of its group.",
      }),
      ...Provenance,
    },
    events: [LabelEdited],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchLabel,
      LabelNameTaken,
      LabelGroupConflict,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Change a label's name, description, colour or group; leave out what stays the same. A new name shows on every task that has the label. " +
        "group: null takes the label out of its group. A new group is rejected when a task, completed or not, would have two labels from it.",
      "labels",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        labelId: "<label id>",
        name: "<new name, optional>",
        description: "<when to use it, optional>",
        colour: optionalColourPlaceholder,
        group: "<group name, or null for none, optional>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
