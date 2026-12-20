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
import { SourceKind } from "./source-kind.ts";
import { SourceNotLinkedToProject } from "./unlink-source-from-project.command.ts";

export const ReadSpan = {
  from: Schema.DateTimeUtc.annotate({
    description:
      "Where the read started, as an ISO-8601 UTC date-time such as 2027-06-01T09:00:00Z.",
  }),
  to: Schema.DateTimeUtc.annotate({
    description:
      "The time of the last message actually seen, as an ISO-8601 UTC date-time. For a read that found nothing new, the time read up to.",
  }),
};

export class ReadLogged extends Domain.Event("ReadLogged", {
  projectId: ProjectId,
  ...ReadSpan,
  actor: Actor,
  ...Provenance,
}) {}

export class SourceKindHasNoReads extends Domain.Rejection(
  "SourceKindHasNoReads",
  { sourceId: SourceId, kind: SourceKind },
  {
    description:
      "Only a whatsapp source takes reads. kind is this source's kind, which happens once, so there is nothing to resume and no read to log.",
  },
) {}

export class ReadEndsBeforeItStarts extends Domain.Rejection("ReadEndsBeforeItStarts", ReadSpan, {
  description:
    "to is before from. Send from as where the read started and to as the last message seen; they may be equal.",
}) {}

export class LogRead extends Domain.Command(
  "LogRead",
  {
    middleware: WriteMiddleware,
    input: { ...OfSource, projectId: ProjectId, ...ReadSpan, ...Provenance },
    events: [ReadLogged],
    rejects: [
      NoAccess,
      NoSuchSource,
      SourceNotLinkedToProject,
      SourceKindHasNoReads,
      ReadEndsBeforeItStarts,
    ],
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
      },
    ),
  },
) {}
