import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoSuchPerson } from "../people/no-such-person.rejection.ts";
import { PeopleWriteMiddleware } from "../people-lookup.middleware.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { ToAskCleared } from "./clear-to-ask.command.ts";
import { FollowUpDate } from "./follow-up-date.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";
import { WaitTarget } from "./wait.ts";

export class WaitingOnAdded extends Domain.Event("WaitingOnAdded", {
  taskId: TaskId,
  on: WaitTarget,
  followUpOn: Schema.NullOr(FollowUpDate),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddWaitingOn extends Domain.Command(
  "AddWaitingOn",
  {
    middleware: PeopleWriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      on: WaitTarget,
      followUpOn: Schema.optionalKey(FollowUpDate).annotateKey({
        description: "A day as YYYY-MM-DD, such as 2027-06-01.",
      }),
      ...Provenance,
    },
    events: [ToAskCleared, WaitingOnAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      NoSuchPerson,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Mark a task as waiting on a person from your people directory, or on something described in text. " +
        "A task can wait on several. followUpOn (YYYY-MM-DD) is optional: the day to chase it, shown in WaitingByPerson; no reminder is sent. " +
        "Adding a wait the task already has changes its followUpOn. A wait on a person clears their to ask on the task. The task stays where it is in the tree.",
      "people",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        on: { _tag: "Person", personId: "<person id>" },
        followUpOn: "<YYYY-MM-DD, optional>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
