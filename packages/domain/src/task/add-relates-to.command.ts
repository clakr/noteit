import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { LateNote } from "./late-note.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { RelatedToItself } from "./related-to-itself.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskRef } from "./task-ref.ts";
import { TaskId } from "./task.id.ts";

export class RelatesToAdded extends Domain.Event("RelatesToAdded", {
  taskId: TaskId,
  related: TaskRef,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddRelatesTo extends Domain.Command(
  "AddRelatesTo",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, related: TaskRef, ...Provenance },
    events: [RelatesToAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      RelatedToItself,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Link two tasks for context with relatesTo. It has no direction, enforces nothing, and may link a task in another of your projects. " +
        "Both tasks list the other in relatesTo. The related task may be completed.",
      "relations",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        related: { projectId: "<project id>", taskId: "<task id>" },
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
