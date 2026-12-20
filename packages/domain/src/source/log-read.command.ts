import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { ProjectId } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { ReadSpan } from "./read-span.ts";
import { OfSource, SourceId } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";
import { SourceNotLinkedToProject } from "./unlink-source-from-project.command.ts";

export class ReadLogged extends Domain.Event("ReadLogged", {
  projectId: ProjectId,
  ...ReadSpan,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SourceKindHasNoReads extends Domain.Rejection(
  "SourceKindHasNoReads",
  { sourceId: SourceId, kind: SourceKind },
  {
    description:
      "Only a whatsapp source takes reads. kind is this source's kind, which happens once, so there is nothing to resume and no read to log.",
  },
) {}

export class LogRead extends Domain.Command(
  "LogRead",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, projectId: ProjectId, ...ReadSpan, ...Provenance },
    events: [ReadLogged],
    rejects: [NoAccess, SourceNotLinkedToProject, SourceKindHasNoReads, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Log a read of a source for one of the projects it is linked to: from when, up to the last message you actually saw. " +
        "Log every read, including one that found nothing. GetProjectReads then answers the project's cursor, where the next read starts.",
      {
        spaceId: "<your userId>",
        sourceId: "<source id>",
        projectId: "<project id>",
        from: "2027-06-01T09:00:00Z",
        to: "2027-06-03T17:45:00Z",
        source: { sourceId: "<your session source id>" },
      },
    ),
  },
) {}
