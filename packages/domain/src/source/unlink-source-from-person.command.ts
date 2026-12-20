import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Provenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { PersonId } from "../people/person.id.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchSource } from "./no-such-source.rejection.ts";
import { OfSource, SourceId } from "./source.id.ts";

export class SourceUnlinkedFromPerson extends Domain.Event("SourceUnlinkedFromPerson", {
  personId: PersonId,
  actor: Actor,
  ...Provenance,
}) {}

export class SourceNotLinkedToPerson extends Domain.Rejection(
  "SourceNotLinkedToPerson",
  { sourceId: SourceId, personId: PersonId, personIds: Schema.Array(PersonId) },
  {
    description:
      "The source isn't linked to this person. personIds lists the people it is linked to.",
  },
) {}

export class UnlinkSourceFromPerson extends Domain.Command(
  "UnlinkSourceFromPerson",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, personId: PersonId, ...Provenance },
    events: [SourceUnlinkedFromPerson],
    rejects: [NoAccess, NoSuchSource, SourceNotLinkedToPerson],
  },
  {
    description: toolDescription("Unlink a source from a person it is linked to.", {
      spaceId: "<your userId>",
      sourceId: "<source id>",
      personId: "<person id>",
    }),
  },
) {}
