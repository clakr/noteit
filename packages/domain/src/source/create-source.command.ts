import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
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
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { ProjectId } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { OfSource, SourceId } from "./source.id.ts";
import { SourceKind, SourceKindInput } from "./source-kind.ts";

export class SourceCreated extends Domain.Event("SourceCreated", {
  name: Schema.NonEmptyString,
  kind: SourceKind,
  projectIds: Schema.Array(ProjectId),
  personIds: Schema.Array(PersonId),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SourceAlreadyExists extends Domain.Rejection(
  "SourceAlreadyExists",
  { sourceId: SourceId },
  {
    description:
      "A source with this sourceId already exists in this space. Pick another sourceId, or reuse that source.",
  },
) {}

export class CreateSource extends Domain.Command(
  "CreateSource",
  {
    middleware: PeopleWriteMiddleware,
    input: {
      ...OfSource,
      name: Schema.NonEmptyString,
      kind: SourceKindInput,
      projectIds: Schema.optionalKey(Schema.Array(ProjectId)),
      personIds: Schema.optionalKey(Schema.Array(PersonId)),
      ...OptionalProvenance,
    },
    events: [SourceCreated],
    rejects: [NoAccess, SourceAlreadyExists, NoSuchProject, NoSuchPerson, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Add a source, where writes come from, such as one WhatsApp chat, one meeting or one harness session, to your space. " +
        "kind is one of whatsapp {}, meeting { date }, session { harness, sessionId }, agent { harness, sessionId } or relayed { date }. " +
        "projectIds and personIds optionally link it to your projects and people. " +
        "Choose a new sourceId and reuse it, with the same commandId, when you retry.",
      "sources",
      {
        spaceId: "<your userId>",
        sourceId: "<new id>",
        name: "<name>",
        kind: { _tag: "session", harness: "<harness name>", sessionId: "<session id>" },
        projectIds: ["<project id>"],
      },
    ),
  },
) {}
