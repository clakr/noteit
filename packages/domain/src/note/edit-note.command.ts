import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Provenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { LateNote } from "../task/late-note.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { toolDescription } from "../tool-description.ts";
import { NoSuchNote } from "./no-such-note.rejection.ts";
import { NoteId } from "./note.id.ts";

/** A note's new body, with the one it replaced kept. */
export class NoteEdited extends Domain.Event("NoteEdited", {
  taskId: TaskId,
  noteId: NoteId,
  body: Schema.NonEmptyString,
  previousBody: Schema.NonEmptyString,
  ...LateNote,
  actor: Actor,
  ...Provenance,
}) {}

export class EditNote extends Domain.Command(
  "EditNote",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      noteId: NoteId,
      body: Schema.NonEmptyString,
      ...Provenance,
    },
    events: [NoteEdited],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, NoSuchNote],
  },
  {
    description: toolDescription(
      "Replace a note's Markdown body. The previous body is kept in the task's activity log.",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<note id>",
        body: "<new Markdown>",
      },
    ),
  },
) {}
