import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type { ActivityEntry, TaskLog } from "../activity/task-activity.view.ts";
import { Note } from "./note.ts";
import { NoteId } from "./note.id.ts";

export const ShownNote = Schema.Struct({
  ...Note.fields,
  addedAt: Schema.NullOr(Schema.DateTimeUtc),
  editedAt: Schema.NullOr(Schema.DateTimeUtc),
});
export type ShownNote = typeof ShownNote.Type;

const NoteWrite = Schema.Struct({
  _tag: Schema.Literals(["NoteAdded", "FyiAdded", "NoteEdited"]),
  noteId: NoteId,
});
const noteWriteOf = Schema.decodeUnknownOption(NoteWrite);

type NoteTimes = Pick<ShownNote, "addedAt" | "editedAt">;

const timesFrom = (entries: ReadonlyArray<ActivityEntry>): ReadonlyMap<NoteId, NoteTimes> => {
  const times = new Map<NoteId, NoteTimes>();
  for (const { at, outcome } of entries) {
    if (outcome._tag !== "Applied") continue;
    const write = noteWriteOf(outcome.event);
    if (Option.isNone(write)) continue;
    const { _tag, noteId } = write.value;
    const before = times.get(noteId) ?? { addedAt: null, editedAt: null };
    times.set(
      noteId,
      _tag === "NoteEdited" ? { ...before, editedAt: at } : { ...before, addedAt: at },
    );
  }
  return times;
};

export const showNotes = (
  notes: ReadonlyArray<Note>,
  log: Option.Option<TaskLog>,
): ReadonlyArray<ShownNote> => {
  const times = timesFrom(Option.match(log, { onNone: () => [], onSome: (l) => l.entries }));
  return notes.map((note) => ({
    ...note,
    ...(times.get(note.noteId) ?? { addedAt: null, editedAt: null }),
  }));
};
