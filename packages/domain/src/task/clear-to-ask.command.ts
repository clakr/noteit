import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { PersonId } from "../people/person.id.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { LateNote } from "./late-note.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskId } from "./task.id.ts";

export class ToAskCleared extends Domain.Event("ToAskCleared", {
  taskId: TaskId,
  personId: PersonId,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NotToAsk extends Domain.Rejection(
  "NotToAsk",
  { taskId: TaskId, personId: PersonId, toAsk: Schema.Array(PersonId) },
  {
    description:
      "The task has nothing to ask this person. toAsk lists the people it does: send one of those as personId.",
  },
) {}

export class ClearToAsk extends Domain.Command(
  "ClearToAsk",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, personId: PersonId, ...Provenance },
    events: [ToAskCleared],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, NotToAsk, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Clear a person to ask from a task, when the question is dropped or was answered without waiting. " +
        "Allowed on a completed task, flagged as a late note.",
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
