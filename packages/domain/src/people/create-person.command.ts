import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { UserId } from "../user/user.id.ts";
import { PersonId } from "./person.id.ts";

export class PersonCreated extends Domain.Event("PersonCreated", {
  personId: PersonId,
  name: Schema.NonEmptyString,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class PersonAlreadyExists extends Domain.Rejection(
  "PersonAlreadyExists",
  { personId: PersonId },
  {
    description:
      "Your people directory already has a person with this personId. Pick another personId.",
  },
) {}

export class CreatePerson extends Domain.Command(
  "CreatePerson",
  {
    middleware: WriteMiddleware,
    input: { spaceId: UserId, personId: PersonId, name: Schema.NonEmptyString, ...Provenance },
    events: [PersonCreated],
    rejects: [NoAccess, PersonAlreadyExists, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Add a person, such as a client or a collaborator, to your people directory, so tasks can name them in requestedBy and waitingOn. " +
        "Check FindPeople first so you don't add someone twice. " +
        "Choose a new personId and reuse it, with the same commandId, when you retry.",
      "people",
      {
        spaceId: "<your userId>",
        personId: "<new id>",
        name: "<name>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
