import * as Domain from "@alchemy.run/domain";
import { NoteId } from "./note.id.ts";

export class NoteAlreadyExists extends Domain.Rejection(
  "NoteAlreadyExists",
  { noteId: NoteId },
  {
    description:
      "The task already has a note with this noteId. Pick another id, or resend the original commandId if this was a retry.",
  },
) {}
