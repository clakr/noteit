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
import { TaskId } from "./task.id.ts";

export class BlockerRemoved extends Domain.Event("BlockerRemoved", {
  taskId: TaskId,
  blockerId: TaskId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NotBlockedBy extends Domain.Rejection(
  "NotBlockedBy",
  { taskId: TaskId, blockerId: TaskId, blockedBy: Schema.Array(TaskId) },
  {
    description:
      "blockerId doesn't block this task. blockedBy lists the tasks that do: send one of those as blockerId.",
  },
) {}

export class RemoveBlocker extends Domain.Command(
  "RemoveBlocker",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, blockerId: TaskId, ...Provenance },
    events: [BlockerRemoved],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      NotBlockedBy,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Remove a blocks relation added by mistake: blockerId no longer blocks taskId. " +
        "A blocker that is completed stops blocking by itself, so there's no need to remove it then.",
      "relations",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<blocked task id>",
        blockerId: "<blocking task id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
