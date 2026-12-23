import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { ForceNeedsReason } from "./force-needs-reason.rejection.ts";
import { ForceInput, OverrodeBlockers, OverrodeOpenSubtasks } from "./forced-override.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskHasOpenSubtasks } from "./task-has-open-subtasks.rejection.ts";
import { TaskIsBlocked } from "./task-is-blocked.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

const Completion = {
  outcome: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description:
        "Optional. Markdown saying what came of the task: what was done, what was decided. It can't be edited later; add a late note instead.",
    }),
  ),
  revisitOn: Schema.optionalKey(
    FollowUpDate.annotate({
      description:
        "Optional. The day to check the task again, as YYYY-MM-DD. RevisitsDue lists it then; nothing reminds anyone.",
    }),
  ),
};

export class TaskCompleted extends Domain.Event("TaskCompleted", {
  taskId: TaskId,
  completedAt: Schema.optionalKey(Schema.DateTimeUtc),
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
    input: { ...InProject, taskId: TaskId, ...Completion, ...ForceInput, ...Provenance },
    events: [TaskCompleted],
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
  },
  {
    description: toolDescription(
      "Complete an open or in-progress task. A completed task can't be changed until it is reopened. " +
        "A task with an open blocker, or a subtask at any depth that isn't completed, can't be completed unless forced with a reason. " +
        "outcome says what came of it, and revisitOn is the day to check it again; TaskContext shows both in task.completion.",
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
    ),
  },
) {}
