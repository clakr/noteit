import * as Domain from "@alchemy.run/domain";
import { Provenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchSource } from "./no-such-source.rejection.ts";
import { OfSource } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";

export class SourceKindChanged extends Domain.Event("SourceKindChanged", {
  kind: SourceKind,
  previousKind: SourceKind,
  actor: Actor,
  ...Provenance,
}) {}

export class ChangeSourceKind extends Domain.Command(
  "ChangeSourceKind",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, kind: SourceKind, ...Provenance },
    events: [SourceKindChanged],
    rejects: [NoAccess, NoSuchSource],
  },
  {
    description: toolDescription(
      "Reclassify a source as another kind, with all of the new kind's fields. The change is logged and GetSource keeps the kinds it had. " +
        "Every write that cites the source shows its new kind.",
      {
        spaceId: "<your userId>",
        sourceId: "<source id>",
        kind: { _tag: "meeting", date: "2027-06-01" },
        reason: "<why it is another kind>",
      },
    ),
  },
) {}
