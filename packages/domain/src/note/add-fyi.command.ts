import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { PeopleWriteMiddleware } from "../people-lookup.middleware.ts";
import { NoSuchPerson } from "../people/no-such-person.rejection.ts";
import { PersonId } from "../people/person.id.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { LateNote } from "../task/late-note.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoteId } from "./note.id.ts";
import { NoteAlreadyExists } from "./note-already-exists.rejection.ts";

export class FyiAdded extends Domain.Event("FyiAdded", {
  taskId: TaskId,
  noteId: NoteId,
  body: Schema.NonEmptyString,
  to: Schema.Array(PersonId),
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddFyi extends Domain.Command(
  "AddFyi",
  {
    middleware: PeopleWriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      noteId: NoteId,
      body: Schema.NonEmptyString,
      to: Schema.NonEmptyArray(PersonId),
      ...Provenance,
    },
    events: [FyiAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      NoteAlreadyExists,
      NoSuchPerson,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Write an FYI: a Markdown note on a task for one or more people in your directory, which stays open until you resolve it with ResolveFyi once they have been told. " +
        "An FYI on a completed task is allowed, and flagged as a late note.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<new id>",
        body: "<Markdown>",
        to: ["<person id>"],
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
