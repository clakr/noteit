import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { attribution } from "../activity/provenance.ts";
import { UserId } from "../user/user.id.ts";
import { CreatePerson, PersonAlreadyExists, PersonCreated } from "./create-person.command.ts";
import { checkPeopleAccess } from "./people-access.ts";
import { Person } from "./person.ts";

/** One user's people, keyed by the id of their space (ADR 0001, ADR 0004). */
export class PeopleDirectory extends Domain.Aggregate("PeopleDirectory", {
  id: UserId,
  state: Schema.Struct({ people: Schema.Array(Person) }),
  initial: { people: [] },
  commands: [CreatePerson],
  keyOf: (cmd) => cmd.spaceId,
  decide: {
    CreatePerson: Effect.fn(function* (directory, cmd) {
      yield* checkPeopleAccess(cmd.spaceId);
      if (directory.people.some((person) => person.personId === cmd.personId))
        return yield* new PersonAlreadyExists({ personId: cmd.personId });
      return [
        new PersonCreated({ personId: cmd.personId, name: cmd.name, ...(yield* attribution(cmd)) }),
      ];
    }),
  },
  evolve: {
    PersonCreated: (directory, e) => ({
      people: [...directory.people, { personId: e.personId, name: e.name }],
    }),
  },
}) {}
