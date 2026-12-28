import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskRef } from "./task-ref.ts";
import { TaskId } from "./task.id.ts";

export class RelatesToRemoved extends Domain.Event("RelatesToRemoved", {
  taskId: TaskId,
  related: TaskRef,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NotRelatedTo extends Domain.Rejection(
  "NotRelatedTo",
  { taskId: TaskId, related: TaskRef, relatesTo: Schema.Array(TaskRef) },
  {
    description:
      "The task isn't related to this one. relatesTo lists the tasks it is related to: send one of those as related, exactly as listed.",
  },
) {}

export class RemoveRelatesTo extends Domain.Command(
  "RemoveRelatesTo",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, related: TaskRef, ...Provenance },
    events: [RelatesToRemoved],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      NotRelatedTo,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Remove a relatesTo link from both tasks. Send it from either side.",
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
