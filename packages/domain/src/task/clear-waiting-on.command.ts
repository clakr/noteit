import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { LateNote } from "./late-note.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskId } from "./task.id.ts";
import { Wait, WaitTarget } from "./wait.ts";

export class WaitingOnCleared extends Domain.Event("WaitingOnCleared", {
  taskId: TaskId,
  on: WaitTarget,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NotWaitingOn extends Domain.Rejection(
  "NotWaitingOn",
  { taskId: TaskId, on: WaitTarget, waitingOn: Schema.Array(Wait) },
  {
    description:
      "The task isn't waiting on this. waitingOn lists what it is waiting on: send one of those as on, exactly as listed.",
  },
) {}

export class ClearWaitingOn extends Domain.Command(
  "ClearWaitingOn",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, on: WaitTarget, ...Provenance },
    events: [WaitingOnCleared],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, NotWaitingOn, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Clear one wait from a task when it is over. on is the wait as ProjectOutline lists it in the task's waitingOn. " +
        "Allowed on a completed task, flagged as a late note.",
      "people",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        on: { _tag: "Text", text: "<what it waits on>" },
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
