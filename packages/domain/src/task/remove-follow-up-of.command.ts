import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { FollowUp } from "./follow-up.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

export class FollowUpOfRemoved extends Domain.Event("FollowUpOfRemoved", {
  taskId: TaskId,
  of: TaskId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NotFollowUpOf extends Domain.Rejection(
  "NotFollowUpOf",
  { taskId: TaskId, of: TaskId, followUpOf: Schema.Array(FollowUp) },
  {
    description:
      "The task isn't a follow-up of this one. followUpOf lists the tasks it follows up: send one of their taskIds as of.",
  },
) {}

export class RemoveFollowUpOf extends Domain.Command(
  "RemoveFollowUpOf",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, of: TaskId, ...Provenance },
    events: [FollowUpOfRemoved],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      NotFollowUpOf,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Remove a followUpOf relation added by mistake: taskId is no longer a follow-up of of.",
      "relations",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<follow-up task id>",
        of: "<task id it follows up>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
