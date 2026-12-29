import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { CompletionCycle } from "./completion-cycle.rejection.ts";
import { LateNote } from "./late-note.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { RelatedToItself } from "./related-to-itself.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskNotInProject } from "./task-not-in-project.rejection.ts";
import { TaskId } from "./task.id.ts";

export class BlockerAdded extends Domain.Event("BlockerAdded", {
  taskId: TaskId,
  blockerId: TaskId,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class BlocksCycle extends Domain.Rejection(
  "BlocksCycle",
  { taskId: TaskId, blockerId: TaskId, cycle: Schema.Array(TaskId) },
  {
    description:
      "blockerId already waits on taskId through blocks, so this would make a cycle where no task could ever go first. " +
      "cycle lists the tasks from taskId on, each blocking the next, so the last would block the first. " +
      "Remove one of those blocks with RemoveBlocker first, or leave this one out.",
  },
) {}

export class AddBlocker extends Domain.Command(
  "AddBlocker",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, blockerId: TaskId, ...Provenance },
    events: [BlockerAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      TaskNotInProject,
      RelatedToItself,
      BlocksCycle,
      CompletionCycle,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Record that blockerId blocks taskId: taskId can't be started or completed while blockerId is open or in progress, unless forced with a reason. " +
        "Both tasks must be in the same project.",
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
