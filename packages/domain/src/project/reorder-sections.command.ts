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

export class SectionsReordered extends Domain.Event("SectionsReordered", {
  sectionIds: Schema.Array(SectionId),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SectionOrderMismatch extends Domain.Rejection(
  "SectionOrderMismatch",
  { sectionIds: Schema.Array(SectionId) },
  {
    description:
      "sectionIds must list every section of the project exactly once. sectionIds here holds the project's sections in their current order.",
  },
) {}

export class ReorderSections extends Domain.Command(
  "ReorderSections",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, sectionIds: Schema.Array(SectionId), ...Provenance },
    events: [SectionsReordered],
    rejects: [NoAccess, NoSuchProject, SectionOrderMismatch, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Put a project's sections in a new order. List every section of the project exactly once, first to last.",
      "projects",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        sectionIds: ["<first section id>", "<second section id>"],
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
