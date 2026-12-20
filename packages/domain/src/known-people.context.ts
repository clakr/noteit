import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { PersonId } from "./people/person.id.ts";

export class KnownPeople extends Domain.RequestContext<KnownPeople>()(
  "noteit/KnownPeople",
  Schema.Array(PersonId),
) {}
