import * as Schema from "effect/Schema";

export const SectionId = Schema.NonEmptyString.pipe(Schema.brand("SectionId"));
export type SectionId = typeof SectionId.Type;
