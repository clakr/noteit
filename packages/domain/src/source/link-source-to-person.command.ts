import * as Domain from "@alchemy.run/domain";
import {
  CitationRejections,
  OptionalProvenance,
  RecordedProvenance,
} from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoSuchPerson } from "../people/no-such-person.rejection.ts";
import { PersonId } from "../people/person.id.ts";
import { PeopleWriteMiddleware } from "../people-lookup.middleware.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { toolDescription } from "../tool-description.ts";
import { OfSource } from "./source.id.ts";

export class SourceLinkedToPerson extends Domain.Event("SourceLinkedToPerson", {
  personId: PersonId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class LinkSourceToPerson extends Domain.Command(
  "LinkSourceToPerson",
  {
    middleware: PeopleWriteMiddleware,
    input: { ...OfSource, personId: PersonId, ...OptionalProvenance },
    events: [SourceLinkedToPerson],
    rejects: [NoAccess, NoSuchPerson, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Link a source to a person in your people directory, such as someone in the chat. Linking one already linked changes nothing.",
      "sources",
      { spaceId: "<your userId>", sourceId: "<source id>", personId: "<person id>" },
    ),
  },
) {}
