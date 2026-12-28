import * as Domain from "@alchemy.run/domain";
import {
  CitationRejections,
  OptionalProvenance,
  RecordedProvenance,
} from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { OfSource } from "./source.id.ts";
import { SourceKind, SourceKindInput } from "./source-kind.ts";

export class SourceKindChanged extends Domain.Event("SourceKindChanged", {
  kind: SourceKind,
  previousKind: SourceKind,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class ChangeSourceKind extends Domain.Command(
  "ChangeSourceKind",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, kind: SourceKindInput, ...OptionalProvenance },
    events: [SourceKindChanged],
    rejects: [NoAccess, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Reclassify a source as another kind, with all of the new kind's fields. The change is logged and GetSource keeps the kinds it had. " +
        "Every write that cites the source shows its new kind.",
      "sources",
      {
        spaceId: "<your userId>",
        sourceId: "<source id>",
        kind: { _tag: "meeting", date: "2027-06-01" },
        reason: "<why it is another kind>",
      },
    ),
  },
) {}
