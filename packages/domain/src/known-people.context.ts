import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { PersonId } from "./people/person.id.ts";

/**
 * The people in the current actor's own directory, as the read side had
 * them when the request came in. A project's `decide` checks person
 * references against it (ADR 0001), so a person in another user's
 * directory is never known.
 */
export class KnownPeople extends Domain.RequestContext<KnownPeople>()(
  "noteit/KnownPeople",
  Schema.Array(PersonId),
) {}
