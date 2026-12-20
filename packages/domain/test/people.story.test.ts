import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { CurrentActor } from "../src/current-actor.context.ts";
import { NoAccess } from "../src/project/no-access.rejection.ts";
import {
  CreatePerson,
  PersonAlreadyExists,
  PersonCreated,
} from "../src/people/create-person.command.ts";
import { FindPeople } from "../src/people/find-people.query.ts";
import { ListPeople } from "../src/people/list-people.query.ts";
import { PeopleDirectory } from "../src/people/people-directory.aggregate.ts";
import { PersonId } from "../src/people/person.id.ts";
import {
  ana,
  anaInClaudeCode,
  ben,
  benInClaudeCode,
  storyOptions,
  cites,
  citing,
} from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);

const carla = PersonId.make("pe-carla");
const dan = PersonId.make("pe-dan");
const anasPeople = PeopleDirectory.ref(ana);
const bensPeople = PeopleDirectory.ref(ben);
const actor = anaInClaudeCode;

const carlaCreated = new PersonCreated({ ...cites, personId: carla, name: "Carla Diaz", actor });
const danCreated = new PersonCreated({ ...cites, personId: dan, name: "Dan Carlsen", actor });

describe("CreatePerson", () => {
  it.effect("adds a person to the user's own directory", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new CreatePerson({
          ...cites,
          spaceId: ana,
          personId: carla,
          name: "Carla Diaz",
          reason: "Client",
        }),
      ),
      Story.then(
        anasPeople,
        new PersonCreated({
          ...cites,
          personId: carla,
          name: "Carla Diaz",
          actor,
          reason: "Client",
        }),
      ),
    ),
  );

  it.effect("rejects a personId already in the directory", () =>
    story(
      Story.given(anasPeople, carlaCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.when(
        new CreatePerson({ ...cites, spaceId: ana, personId: carla, name: "Someone else" }),
      ),
      Story.rejected(new PersonAlreadyExists({ personId: carla })),
    ),
  );

  it.effect("keeps one user out of another user's directory", () =>
    story(
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new CreatePerson({ ...cites, spaceId: ana, personId: carla, name: "Carla Diaz" })),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.then(anasPeople),
    ),
  );

  it.effect("lets two users choose the same personId without meeting", () =>
    story(
      Story.given(anasPeople, carlaCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.when(new CreatePerson({ ...cites, spaceId: ben, personId: carla, name: "Carla Ng" })),
      Story.then(
        bensPeople,
        new PersonCreated({ ...cites, personId: carla, name: "Carla Ng", actor: benInClaudeCode }),
      ),
    ),
  );
});

describe("ListPeople", () => {
  it.effect("lists the user's people, oldest first", () =>
    story(
      Story.given(anasPeople, carlaCreated, danCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(ListPeople, { spaceId: ana }, (result) =>
        expectPeople(result.people, [
          { personId: carla, name: "Carla Diaz" },
          { personId: dan, name: "Dan Carlsen" },
        ]),
      ),
    ),
  );

  it.effect("answers an empty list for a user with no people yet", () =>
    story(
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(ListPeople, { spaceId: ana }, (result) => expectPeople(result.people, [])),
    ),
  );

  it.effect("never shows another user's people", () =>
    story(
      Story.given(anasPeople, carlaCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(ListPeople, { spaceId: ana }),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.query(ListPeople, { spaceId: ben }, (result) => expectPeople(result.people, [])),
    ),
  );
});

describe("FindPeople", () => {
  it.effect("finds people whose name holds the text, ignoring case", () =>
    story(
      Story.given(anasPeople, carlaCreated, danCreated),
      Story.provide(CurrentActor, actor),
      citing,
      Story.query(FindPeople, { spaceId: ana, name: "carl" }, (result) =>
        expectPeople(result.people, [
          { personId: carla, name: "Carla Diaz" },
          { personId: dan, name: "Dan Carlsen" },
        ]),
      ),
      Story.query(FindPeople, { spaceId: ana, name: "DIAZ" }, (result) =>
        expectPeople(result.people, [{ personId: carla, name: "Carla Diaz" }]),
      ),
      Story.query(FindPeople, { spaceId: ana, name: "Eve" }, (result) =>
        expectPeople(result.people, []),
      ),
    ),
  );

  it.effect("never finds another user's people", () =>
    story(
      Story.given(anasPeople, carlaCreated),
      Story.provide(CurrentActor, benInClaudeCode),
      citing,
      Story.query(FindPeople, { spaceId: ana, name: "Carla" }),
      Story.rejected(new NoAccess({ spaceId: ana, yourUserId: ben })),
      Story.query(FindPeople, { spaceId: ben, name: "Carla" }, (result) =>
        expectPeople(result.people, []),
      ),
    ),
  );
});

function expectPeople(actual: ReadonlyArray<unknown>, expected: ReadonlyArray<unknown>): void {
  expect(actual).toEqual(expected);
}
