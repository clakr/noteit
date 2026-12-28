import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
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

export class FyiResolved extends Domain.Event("FyiResolved", {
  taskId: TaskId,
  noteId: NoteId,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NotAnFyi extends Domain.Rejection(
  "NotAnFyi",
  { noteId: NoteId },
  {
    description:
      "This note is a plain note, not an FYI, so there is nothing to resolve. Check the noteId with TaskNotes.",
  },
) {}

export class ResolveFyi extends Domain.Command(
  "ResolveFyi",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, noteId: NoteId, ...Provenance },
    events: [FyiResolved],
    rejects: [NoAccess, NoSuchProject, NoSuchTask, NoSuchNote, NotAnFyi, ...CitationRejections],
  },
  {
    description: toolDescription(
      'Resolve an FYI once the people it is for have been told; say how in reason, such as "Told them on a call". ' +
        "Resolving one already resolved changes nothing. Allowed on a completed task, flagged as a late note.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<note id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
