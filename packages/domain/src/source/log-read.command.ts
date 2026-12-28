import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { ProjectId } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskReopened } from "../task/reopen-task.command.ts";
import { TaskStarted } from "../task/start-task.command.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { ReadSpan } from "./read-span.ts";
import { OfSource, SourceId } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";
import { SourceNotLinkedToProject } from "./unlink-source-from-project.command.ts";

export class ReadLogged extends Domain.Event("ReadLogged", {
  projectId: ProjectId,
  ...ReadSpan,
  forTaskId: Schema.optionalKey(TaskId),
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
    input: {
      ...OfSource,
      projectId: ProjectId,
      from: ReadSpan.from.annotateKey({
        description:
          "Where the read started, as an ISO-8601 UTC date-time such as 2027-06-01T09:00:00Z.",
      }),
      to: ReadSpan.to.annotateKey({
        description:
          "The last message you actually saw, as an ISO-8601 UTC date-time; read topic sources.",
      }),
      forTaskId: Schema.optionalKey(
        TaskId.annotate({
          description:
            "A task in the project this read was done for alone. It doesn't move the cursor.",
        }),
      ),
      ...Provenance,
    },
    events: [ReadLogged, TaskStarted, TaskReopened],
    rejects: [
      NoAccess,
      SourceNotLinkedToProject,
      SourceKindHasNoReads,
      NoSuchTask,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Log a read of a source for one of the projects it is linked to: from when, up to the last message you actually saw. " +
        "Log every read, including one that found nothing. GetProjectReads then answers the project's cursor, where the next read starts. " +
        "For a read done for one task alone, pass its forTaskId: it is logged but doesn't move the cursor. " +
        "If that task is open, the read also starts it as StartTask would, unless it or an ancestor it would start is blocked.",
      "sources",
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
