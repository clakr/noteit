import * as Schema from "effect/Schema";
import { AttachmentRecord } from "../note/note.ts";
import { ReferenceId } from "./reference.id.ts";

export const Reference = Schema.Struct({
  referenceId: ReferenceId,
  title: Schema.NonEmptyString,
  url: Schema.NullOr(Schema.NonEmptyString),
  body: Schema.NullOr(Schema.NonEmptyString),
  files: Schema.Array(AttachmentRecord),
  late: Schema.Boolean,
  removed: Schema.Boolean,
});
export type Reference = typeof Reference.Type;
