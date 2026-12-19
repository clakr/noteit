import * as Domain from "@alchemy.run/domain";
import { TaskId } from "../task/task.id.ts";
import { NoteId } from "./note.id.ts";

export class NoSuchNote extends Domain.Rejection(
  "NoSuchNote",
  { taskId: TaskId, noteId: NoteId },
  {
    description:
      "The task has no note with this noteId. List the task's notes with TaskNotes to find it.",
  },
) {}
