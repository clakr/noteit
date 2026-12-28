import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { toolDescription } from "../tool-description.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { InProject } from "./project.id.ts";
import { SectionId } from "./section.id.ts";

export class SectionCreated extends Domain.Event("SectionCreated", {
  sectionId: SectionId,
  name: Schema.NonEmptyString,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SectionAlreadyExists extends Domain.Rejection(
  "SectionAlreadyExists",
  { sectionId: SectionId },
  {
    description: "This project already has a section with this sectionId. Pick another sectionId.",
  },
) {}

export class CreateSection extends Domain.Command(
  "CreateSection",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, sectionId: SectionId, name: Schema.NonEmptyString, ...Provenance },
    events: [SectionCreated],
    rejects: [NoAccess, NoSuchProject, SectionAlreadyExists, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Create a section, a named grouping of a project's tasks, at the end of the project's sections. " +
        "Sections are for categorising, not for status. " +
        "Choose a new sectionId and reuse it, with the same commandId, when you retry.",
      "projects",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        sectionId: "<new id>",
        name: "<name>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
