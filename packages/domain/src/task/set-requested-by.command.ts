import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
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

export class RequestedBySet extends Domain.Event("RequestedBySet", {
  taskId: TaskId,
  requestedBy: Schema.Array(PersonId),
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class SetRequestedBy extends Domain.Command(
  "SetRequestedBy",
  {
    middleware: PeopleWriteMiddleware,
    input: { ...InProject, taskId: TaskId, requestedBy: Schema.Array(PersonId), ...Provenance },
    events: [RequestedBySet],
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
      "Set the people a task is for or who asked for it. requestedBy replaces the whole list; an empty list clears it. " +
        "Each personId must be in your people directory (ListPeople, FindPeople, CreatePerson).",
      "people",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        requestedBy: ["<person id>"],
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
