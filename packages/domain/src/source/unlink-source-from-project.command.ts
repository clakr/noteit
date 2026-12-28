import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import {
  CitationRejections,
  OptionalProvenance,
  RecordedProvenance,
} from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { ProjectId } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { OfSource, SourceId } from "./source.id.ts";

export class SourceUnlinkedFromProject extends Domain.Event("SourceUnlinkedFromProject", {
  projectId: ProjectId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SourceNotLinkedToProject extends Domain.Rejection(
  "SourceNotLinkedToProject",
  { sourceId: SourceId, projectId: ProjectId, projectIds: Schema.Array(ProjectId) },
  {
    description:
      "The source isn't linked to this project. projectIds lists the projects it is linked to.",
  },
) {}

export class UnlinkSourceFromProject extends Domain.Command(
  "UnlinkSourceFromProject",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, projectId: ProjectId, ...OptionalProvenance },
    events: [SourceUnlinkedFromProject],
    rejects: [NoAccess, SourceNotLinkedToProject, ...CitationRejections],
  },
  {
    description: toolDescription("Unlink a source from a project it is linked to.", "sources", {
      spaceId: "<your userId>",
      sourceId: "<source id>",
      projectId: "<project id>",
    }),
  },
) {}
