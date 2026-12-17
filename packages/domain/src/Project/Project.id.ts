import * as Schema from "effect/Schema";

export const ProjectId = Schema.NonEmptyString.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;
