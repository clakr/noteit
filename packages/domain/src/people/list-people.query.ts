import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { PeopleList } from "./people-list.view.ts";
import { Person } from "./person.ts";
import { currentSpace } from "../current-actor.context.ts";

export class ListPeople extends Domain.Query(
  "ListPeople",
  {
    input: {},
    success: Schema.Struct({ people: Schema.Array(Person) }),
    waitsFor: [PeopleList],
    middleware: [Session],
  },
  {
    description: toolDescription(
      "List the people in your people directory, oldest first.",
      "people",
      {},
    ),
  },
) {}

export const ListPeopleLive = ListPeople.toLayer(
  Effect.gen(function* () {
    const lists = yield* PeopleList;
    return Effect.fn(function* () {
      const spaceId = yield* currentSpace;
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      return { people: Option.match(list, { onNone: () => [], onSome: (l) => l.people }) };
    });
  }),
);
