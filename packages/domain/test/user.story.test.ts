import { describe, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { storyOptions } from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);
import { type Actor, CurrentActor } from "../src/current-actor.context.ts";
import { LoginIdentity } from "../src/user/login-identity.aggregate.ts";
import { loginIdentityId } from "../src/user/login-identity.id.ts";
import { SignIn, UserSignedUp } from "../src/user/sign-in.command.ts";
import { UserId } from "../src/user/user.id.ts";
import { WhoAmI } from "../src/user/who-am-i.query.ts";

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
    const actor: Actor = {
      userId: UserId.make("u-1"),
      client: { id: "c-cli", name: "noteit CLI" },
    };
    return story(Story.provide(CurrentActor, actor), Story.query(WhoAmI, {}, actor));
  });
});
