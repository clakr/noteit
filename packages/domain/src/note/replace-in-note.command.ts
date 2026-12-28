import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance } from "../activity/provenance.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { TaskId } from "../task/task.id.ts";
import { ManyMatches } from "../text/many-matches.rejection.ts";
import { NoMatch } from "../text/no-match.rejection.ts";
import { FindAndReplace } from "../text/replace-text.ts";
import { toolDescription } from "../tool-description.ts";
import { NoteEdited } from "./edit-note.command.ts";
import { NoSuchNote } from "./no-such-note.rejection.ts";
import { NoteId } from "./note.id.ts";

export class NoteWouldBeEmpty extends Domain.Rejection(
  "NoteWouldBeEmpty",
  { taskId: TaskId, noteId: NoteId },
  {
    description:
      "The replacement would leave the note's body empty, and a note can't be empty. Keep some text, or write the current note with AddNote and mark this one as replaced with ReplaceNote.",
  },
) {}

export class ReplaceInNote extends Domain.Command(
  "ReplaceInNote",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      ...Provenance,
      taskId: TaskId,
      noteId: NoteId,
      ...FindAndReplace,
    },
    events: [NoteEdited],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      NoSuchNote,
      NoMatch,
      ManyMatches,
      NoteWouldBeEmpty,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Find and replace text in a note's Markdown body, for a small change without sending the whole body. " +
        "find is exact and case-sensitive, and must match once unless replaceAll is true. " +
        "The previous body is kept in the task's activity log. Allowed on a completed task, flagged as a late note.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        noteId: "<note id>",
        find: "<exact text to change>",
        replace: "<new text>",
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
