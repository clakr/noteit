import * as Schema from "effect/Schema";

/** The id a client chooses for a person, unique within its space's people directory. */
export const PersonId = Schema.NonEmptyString.pipe(Schema.brand("PersonId"));
export type PersonId = typeof PersonId.Type;
