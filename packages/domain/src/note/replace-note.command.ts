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

export class NoteReplaced extends Domain.Event("NoteReplaced", {
  taskId: TaskId,
  noteId: NoteId,
  replacedBy: NoteId,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class NoteReplacesItself extends Domain.Rejection(
  "NoteReplacesItself",
  { taskId: TaskId, noteId: NoteId },
  {
    description:
      "A note can't replace itself. Send the newer note as replacedBy, writing it first with AddNote if it doesn't exist yet.",
  },
) {}

export class NoteAlreadyReplaced extends Domain.Rejection(
  "NoteAlreadyReplaced",
  { taskId: TaskId, noteId: NoteId, replacedBy: NoteId },
  {
    description:
      "The note is already replaced by the note in replacedBy. To point to a newer note, replace that one instead: send it as noteId. List the task's notes with TaskNotes.",
  },
) {}

export class ReplacementIsReplaced extends Domain.Rejection(
  "ReplacementIsReplaced",
  { taskId: TaskId, noteId: NoteId, replacedBy: NoteId },
  {
    description:
      "The note you sent as replacedBy (noteId here) is itself replaced by the note in replacedBy. Point at the current note: send that one as replacedBy.",
  },
) {}

export class ReplaceNote extends Domain.Command(
  "ReplaceNote",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      taskId: TaskId,
      noteId: NoteId,
      replacedBy: NoteId,
      ...Provenance,
    },
    events: [NoteReplaced],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      NoSuchNote,
      NoteReplacesItself,
      NoteAlreadyReplaced,
      ReplacementIsReplaced,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Mark a note as replaced by a newer note (replacedBy) on the same task, so readers know which one is current. " +
        "The old note keeps its body; TaskNotes shows its replacedBy. Replacing it again with the same note changes nothing. " +
        "Allowed on a completed task, flagged as a late note.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<old note id>",
        replacedBy: "<newer note id>",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
