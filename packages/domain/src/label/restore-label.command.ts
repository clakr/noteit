import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { LabelId } from "./label.id.ts";
import { NoSuchLabel } from "./no-such-label.rejection.ts";

export class LabelRestored extends Domain.Event("LabelRestored", {
  labelId: LabelId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class RestoreLabel extends Domain.Command(
  "RestoreLabel",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, labelId: LabelId, ...Provenance },
    events: [LabelRestored],
    rejects: [NoAccess, NoSuchProject, NoSuchLabel, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Bring back a retired label, so it can be added to tasks again. Restoring one that isn't retired changes nothing.",
      "labels",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        labelId: "<label id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
