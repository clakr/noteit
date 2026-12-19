import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { NoAccess } from "../project/no-access.rejection.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { UserId } from "../user/user.id.ts";
import { checkPeopleAccess } from "./people-access.ts";
import { PeopleList } from "./people-list.view.ts";
import { Person } from "./person.ts";

export class FindPeople extends Domain.Query(
  "FindPeople",
  {
    input: { spaceId: UserId, name: Schema.NonEmptyString },
    success: Schema.Struct({ people: Schema.Array(Person) }),
    waitsFor: [PeopleList],
    middleware: [Session],
    rejects: [NoAccess],
  },
  {
    description: toolDescription(
      "Find people in your people directory whose name contains the given text, ignoring case, oldest first. " +
        "Use it to reuse a person instead of adding them twice.",
      { spaceId: "<your userId>", name: "<part of a name>" },
    ),
  },
) {}

export const FindPeopleLive = FindPeople.toLayer(
  Effect.gen(function* () {
    const lists = yield* PeopleList;
    return Effect.fn(function* ({ spaceId, name }) {
      yield* checkPeopleAccess(spaceId);
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      const people = Option.match(list, { onNone: () => [], onSome: (l) => l.people });
      const wanted = name.toLowerCase();
      return { people: people.filter((person) => person.name.toLowerCase().includes(wanted)) };
    });
  }),
);
