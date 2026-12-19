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

export class ListPeople extends Domain.Query(
  "ListPeople",
  {
    input: { spaceId: UserId },
    success: Schema.Struct({ people: Schema.Array(Person) }),
    waitsFor: [PeopleList],
    middleware: [Session],
    rejects: [NoAccess],
  },
  {
    description: toolDescription("List the people in your people directory, oldest first.", {
      spaceId: "<your userId>",
    }),
  },
) {}

export const ListPeopleLive = ListPeople.toLayer(
  Effect.gen(function* () {
    const lists = yield* PeopleList;
    return Effect.fn(function* ({ spaceId }) {
      yield* checkPeopleAccess(spaceId);
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      return { people: Option.match(list, { onNone: () => [], onSome: (l) => l.people }) };
    });
  }),
);
