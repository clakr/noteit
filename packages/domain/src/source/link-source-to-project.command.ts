import * as Domain from "@alchemy.run/domain";
import {
  CitationRejections,
  OptionalProvenance,
  RecordedProvenance,
} from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { ProjectId } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { OfSource } from "./source.id.ts";

export class SourceLinkedToProject extends Domain.Event("SourceLinkedToProject", {
  projectId: ProjectId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class LinkSourceToProject extends Domain.Command(
  "LinkSourceToProject",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, projectId: ProjectId, ...OptionalProvenance },
    events: [SourceLinkedToProject],
    rejects: [NoAccess, NoSuchProject, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Link a source to one of your projects. Linking one already linked changes nothing.",
      "sources",
      { spaceId: "<your userId>", sourceId: "<source id>", projectId: "<project id>" },
    ),
  },
) {}
