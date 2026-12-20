import * as Effect from "effect/Effect";
import { KnownPeople } from "../known-people.context.ts";
import { NoSuchPerson } from "./no-such-person.rejection.ts";
import type { PersonId } from "./person.id.ts";

export const knownPeople = Effect.fnUntraced(function* (people: ReadonlyArray<PersonId>) {
  const known = yield* KnownPeople;
  const unknown = people.find((personId) => !known.includes(personId));
  if (unknown !== undefined) return yield* new NoSuchPerson({ personId: unknown });
  return [...new Set(people)];
});
