import * as Schema from "effect/Schema";
import { Uuid } from "../uuid.ts";

export const NoteId = Uuid.pipe(Schema.brand("NoteId"));
export type NoteId = typeof NoteId.Type;
