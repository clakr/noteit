import * as Schema from "effect/Schema";
import { PersonId } from "./person.id.ts";

/** A person in a people directory, as the directory and its readers hold them. */
export const Person = Schema.Struct({ personId: PersonId, name: Schema.NonEmptyString });
export type Person = typeof Person.Type;
