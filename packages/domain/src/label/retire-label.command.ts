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

export class LabelRetired extends Domain.Event("LabelRetired", {
  labelId: LabelId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class RetireLabel extends Domain.Command(
  "RetireLabel",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, labelId: LabelId, ...Provenance },
    events: [LabelRetired],
    rejects: [NoAccess, NoSuchProject, NoSuchLabel, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Retire a label, so it can't be added to more tasks. Tasks that have it keep it, and it keeps its name and group. " +
        "Labels can't be deleted. Retiring a retired label changes nothing; RestoreLabel brings it back.",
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
