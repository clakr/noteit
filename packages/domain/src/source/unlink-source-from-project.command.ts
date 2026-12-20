import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Provenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { ProjectId } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchSource } from "./no-such-source.rejection.ts";
import { OfSource, SourceId } from "./source.id.ts";

export class SourceUnlinkedFromProject extends Domain.Event("SourceUnlinkedFromProject", {
  projectId: ProjectId,
  actor: Actor,
  ...Provenance,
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
    input: { ...OfSource, projectId: ProjectId, ...Provenance },
    events: [SourceUnlinkedFromProject],
    rejects: [NoAccess, NoSuchSource, SourceNotLinkedToProject],
  },
  {
    description: toolDescription("Unlink a source from a project it is linked to.", {
      spaceId: "<your userId>",
      sourceId: "<source id>",
      projectId: "<project id>",
    }),
  },
) {}
