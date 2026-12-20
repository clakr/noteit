import * as Schema from "effect/Schema";

export const PersonId = Schema.NonEmptyString.pipe(Schema.brand("PersonId"));
export type PersonId = typeof PersonId.Type;
