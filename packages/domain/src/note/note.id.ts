import * as Schema from "effect/Schema";

export const NoteId = Schema.NonEmptyString.pipe(Schema.brand("NoteId"));
export type NoteId = typeof NoteId.Type;
