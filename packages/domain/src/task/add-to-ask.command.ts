import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoSuchPerson } from "../people/no-such-person.rejection.ts";
import { PersonId } from "../people/person.id.ts";
import { PeopleWriteMiddleware } from "../people-lookup.middleware.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

export class ToAskAdded extends Domain.Event("ToAskAdded", {
  taskId: TaskId,
  personId: PersonId,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddToAsk extends Domain.Command(
  "AddToAsk",
  {
    middleware: PeopleWriteMiddleware,
    input: { ...InProject, taskId: TaskId, personId: PersonId, ...Provenance },
    events: [ToAskAdded],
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
      "Note that a task has a question still to ask a person from your people directory; the task holds the question. " +
        "Adding a person the task already has changes nothing. Once you have asked, add a wait on them with AddWaitingOn, which clears it.",
      "people",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        personId: "<person id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
