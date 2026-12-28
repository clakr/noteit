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
import { LateNote } from "./late-note.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskNotCompleted } from "./reopen-task.command.ts";
import { TaskId } from "./task.id.ts";

export class TaskRevisitSet extends Domain.Event("TaskRevisitSet", {
  taskId: TaskId,
  revisitOn: Schema.NullOr(FollowUpDate),
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SetRevisit extends Domain.Command(
  "SetRevisit",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      revisitOn: Schema.NullOr(FollowUpDate).annotate({
        description:
          "The day to check the completed task again, as YYYY-MM-DD, or null to clear it.",
      }),
      ...Provenance,
    },
    events: [TaskRevisitSet],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, TaskNotCompleted, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Set or clear the revisit date of a completed task: the day to check it again. " +
        "It is a late note, and works only on a completed task. RevisitsDue lists the tasks due; nothing reminds anyone. " +
        "Reopening the task clears it. Sending the date it has changes nothing.",
      "tasks",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        revisitOn: "<YYYY-MM-DD, or null to clear it>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
