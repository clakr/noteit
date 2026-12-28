import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { toolDescription } from "../tool-description.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { InProject } from "./project.id.ts";

export class ProjectRenamed extends Domain.Event("ProjectRenamed", {
  name: Schema.NonEmptyString,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class RenameProject extends Domain.Command(
  "RenameProject",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, name: Schema.NonEmptyString, ...Provenance },
    events: [ProjectRenamed],
    rejects: [NoAccess, NoSuchProject, ...CitationRejections],
  },
  {
    description: toolDescription("Rename a project.", "projects", {
      spaceId: "<your userId>",
      projectId: "<project id>",
      name: "<new name>",
      source: { sourceId: "<source id>" },
    }),
  },
) {}
