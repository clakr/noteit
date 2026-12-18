import * as Schema from "effect/Schema";

/** The id a client chooses for a section, unique within its project. */
export const SectionId = Schema.NonEmptyString.pipe(Schema.brand("SectionId"));
export type SectionId = typeof SectionId.Type;
