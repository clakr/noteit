import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { ToAskCleared } from "./clear-to-ask.command.ts";
import { WaitingOnCleared } from "./clear-waiting-on.command.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { ForceNeedsReason } from "./force-needs-reason.rejection.ts";
import { ForceInput, OverrodeBlockers, OverrodeOpenSubtasks } from "./forced-override.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { RecordedResolution, Resolution } from "./resolution.ts";
import { TaskHasOpenSubtasks } from "./task-has-open-subtasks.rejection.ts";
import { TaskIsBlocked } from "./task-is-blocked.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

const Completion = {
  outcome: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description:
        "Markdown on what was done or decided. It can't be edited later; add a late note instead.",
    }),
  ),
  revisitOn: Schema.optionalKey(FollowUpDate).annotateKey({
    description:
      "The day to check the task again, as YYYY-MM-DD. RevisitsDue lists it then; nothing reminds anyone.",
  }),
};

export class TaskCompleted extends Domain.Event("TaskCompleted", {
  taskId: TaskId,
  completedAt: Schema.optionalKey(Schema.DateTimeUtc),
  resolution: RecordedResolution,
  ...Completion,
  ...OverrodeBlockers,
  ...OverrodeOpenSubtasks,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class CompleteTask extends Domain.Command(
  "CompleteTask",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      resolution: Schema.optionalKey(Resolution).annotateKey({
        description:
          "How it ended: done (the default) if its work was done, notPlanned if dropped without being done.",
      }),
      ...Completion,
      ...ForceInput,
      ...Provenance,
    },
    events: [WaitingOnCleared, ToAskCleared, TaskCompleted],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      TaskIsBlocked,
      TaskHasOpenSubtasks,
      ForceNeedsReason,
      ...CitationRejections,
    ],
    reply: {
      parentReady: Schema.NullOr(Schema.Struct({ taskId: TaskId, title: Schema.NonEmptyString })),
    },
  },
  {
    description: toolDescription(
      "Complete an open or in-progress task. A completed task can't be changed until it is reopened. " +
        "A task with an open blocker, or a subtask at any depth that isn't completed, can't be completed unless forced with a reason. " +
        "resolution is done (the default) or notPlanned, outcome says what came of it, and revisitOn is the day to check it again; TaskContext shows them in task.completion. " +
        "The reply's parentReady names the parent once nothing under it is left open; it isn't completed for you. " +
        "Clears the task's waits and people to ask.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        outcome: "<Markdown: what came of the task, optional>",
        revisitOn: "<YYYY-MM-DD to check it again, optional>",
        force: "<true to go past open blockers and subtasks, optional>",
        reason: "<why, needed with force>",
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
