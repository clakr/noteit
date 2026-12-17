import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { type Actor, CurrentActor } from "../src/CurrentActor.context.ts";
import { Noteit, NoteitHandlers } from "../src/Noteit.model.ts";
import { LoginIdentity } from "../src/User/LoginIdentity.aggregate.ts";
import { loginIdentityId } from "../src/User/LoginIdentity.id.ts";
import { SignIn, UserSignedUp } from "../src/User/SignIn.command.ts";
import { UserId } from "../src/User/User.id.ts";
import { WhoAmI } from "../src/User/WhoAmI.query.ts";

const story = Story.make(Noteit, { layer: NoteitHandlers });

const anaAtGitHub = loginIdentityId("github", "1001");
const benAtGitHub = loginIdentityId("github", "2002");

describe("SignIn", () => {
  it.effect("creates a user on the first sign-in", () =>
    story(
      Story.when(new SignIn({ loginIdentityId: anaAtGitHub, newUserId: UserId.make("u-1") })),
      Story.then(LoginIdentity.ref(anaAtGitHub), new UserSignedUp({ userId: UserId.make("u-1") })),
      Story.replied({ userId: UserId.make("u-1"), signedUp: true }),
    ),
  );

  it.effect("reaches the same user on a later sign-in", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), new UserSignedUp({ userId: UserId.make("u-1") })),
      Story.when(new SignIn({ loginIdentityId: anaAtGitHub, newUserId: UserId.make("u-2") })),
      Story.then(LoginIdentity.ref(anaAtGitHub)),
      Story.replied({ userId: UserId.make("u-1"), signedUp: false }),
    ),
  );

  it.effect("gives each login identity its own user", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), new UserSignedUp({ userId: UserId.make("u-1") })),
      Story.when(new SignIn({ loginIdentityId: benAtGitHub, newUserId: UserId.make("u-2") })),
      Story.then(LoginIdentity.ref(benAtGitHub), new UserSignedUp({ userId: UserId.make("u-2") })),
      Story.replied({ userId: UserId.make("u-2"), signedUp: true }),
    ),
  );
});

describe("WhoAmI", () => {
  it.effect("answers with the signed-in actor", () => {
    const actor: Actor = { userId: UserId.make("u-1"), client: { id: "c-cli", name: "noteit CLI" } };
    return story(Story.provide(CurrentActor, actor), Story.query(WhoAmI, {}, actor));
  });
});
