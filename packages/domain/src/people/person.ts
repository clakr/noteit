import * as Schema from "effect/Schema";
import { PersonId } from "./person.id.ts";

export const Person = Schema.Struct({ personId: PersonId, name: Schema.NonEmptyString });
export type Person = typeof Person.Type;
