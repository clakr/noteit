import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { LabelNameTaken } from "./label-name-taken.rejection.ts";
import { LabelId } from "./label.id.ts";
import {
  LabelColour,
  LabelDescription,
  LabelGroup,
  LabelName,
  optionalColourPlaceholder,
} from "./label.ts";

export class LabelCreated extends Domain.Event("LabelCreated", {
  labelId: LabelId,
  name: LabelName,
  description: LabelDescription,
  colour: LabelColour,
  group: Schema.NullOr(LabelGroup),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class LabelAlreadyExists extends Domain.Rejection(
  "LabelAlreadyExists",
  { labelId: LabelId },
  {
    description: "This project already has a label with this labelId. Pick another labelId.",
  },
) {}

export class CreateLabel extends Domain.Command(
  "CreateLabel",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      labelId: LabelId,
      name: LabelName,
      description: LabelDescription.annotateKey({ description: "When to use the label." }),
      colour: Schema.optionalKey(LabelColour).annotateKey({
        description: "Grey when left out.",
      }),
      group: Schema.optionalKey(LabelGroup).annotateKey({
        description: "The label's group: a task can have only one label from it.",
      }),
      ...Provenance,
    },
    events: [LabelCreated],
    rejects: [NoAccess, NoSuchProject, LabelAlreadyExists, LabelNameTaken, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Define a label in a project, for marking its tasks. description says when to use it. " +
        "A task can have only one label from a group; a group is only a name on its labels, so there is nothing else to create. " +
        "Names are unique in the project, ignoring case, retired labels included. A name or group has at most 50 characters and a description at most 100. " +
        "Choose a new labelId and reuse it, with the same commandId, when you retry.",
      "labels",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        labelId: "<new id>",
        name: "<name>",
        description: "<when to use it>",
        colour: optionalColourPlaceholder,
        group: "<group name, optional>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
