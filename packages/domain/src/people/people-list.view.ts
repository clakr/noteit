import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../user/user.id.ts";
import { PeopleDirectory } from "./people-directory.aggregate.ts";
import { Person } from "./person.ts";

/**
 * Each space's people, oldest first: the read side that people queries and
 * person references are checked against. Never served itself.
 */
export class PeopleList extends Domain.View("PeopleList", {
  from: [PeopleDirectory],
  key: UserId,
  keyOf: { PeopleDirectory: ({ source }) => source.id },
  state: Schema.Struct({ people: Schema.Array(Person) }),
  initial: { people: [] },
  evolve: {
    PersonCreated: (list, e) => ({
      people: [...list.people, { personId: e.personId, name: e.name }],
    }),
  },
}) {}
