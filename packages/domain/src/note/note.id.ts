import * as Schema from "effect/Schema";

/** The id a client chooses for a note, unique within its task. */
export const NoteId = Schema.NonEmptyString.pipe(Schema.brand("NoteId"));
export type NoteId = typeof NoteId.Type;
