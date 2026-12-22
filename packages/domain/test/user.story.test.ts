import { describe, expect, it } from "@effect/vitest";
import { Story } from "@alchemy.run/domain/Story";
import { Noteit } from "../src/noteit.model.ts";
import { storyOptions } from "./fixtures.ts";

const story = Story.make(Noteit, storyOptions);
import { type Actor, CurrentActor } from "../src/current-actor.context.ts";
import { LoginIdentity } from "../src/user/login-identity.aggregate.ts";
import { loginIdentityId } from "../src/user/login-identity.id.ts";
import type { CopiedProfile, Profile } from "../src/user/profile.ts";
import { ProfileCopied, SignIn, UserSignedUp } from "../src/user/sign-in.command.ts";
import { UserId } from "../src/user/user.id.ts";
import { WhoAmI } from "../src/user/who-am-i.query.ts";
import * as Schema from "effect/Schema";

const anaAtGitHub = loginIdentityId("github", "1001");
const benAtGitHub = loginIdentityId("github", "2002");

const anaProfile: Profile = {
  name: "Ana Diaz",
  handle: "ana",
  email: "ana@example.com",
  avatarUrl: "https://avatars.example/ana.png",
};
const renamedAna: Profile = { ...anaProfile, name: "Ana Díaz" };
const benProfile: Profile = { name: "ben", handle: "ben", email: null, avatarUrl: null };
const anaBeforeHandles: CopiedProfile = {
  name: "Ana Diaz",
  avatarUrl: "https://avatars.example/ana.png",
};
const anaSignedUp = new UserSignedUp({ userId: UserId.make("u-1") });
const anaProfileCopied = new ProfileCopied({ userId: UserId.make("u-1"), profile: anaProfile });

describe("SignIn", () => {
  it.effect("creates a user on the first sign-in and copies their profile", () =>
    story(
      Story.when(
        new SignIn({
          loginIdentityId: anaAtGitHub,
          newUserId: UserId.make("u-1"),
          profile: anaProfile,
        }),
      ),
      Story.then(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
      Story.replied({ userId: UserId.make("u-1"), signedUp: true }),
    ),
  );

  it.effect("reaches the same user on a later sign-in", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
      Story.when(
        new SignIn({
          loginIdentityId: anaAtGitHub,
          newUserId: UserId.make("u-2"),
          profile: anaProfile,
        }),
      ),
      Story.then(LoginIdentity.ref(anaAtGitHub)),
      Story.replied({ userId: UserId.make("u-1"), signedUp: false }),
    ),
  );

  it.effect("copies the profile again when it changed at the login provider", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
      Story.when(
        new SignIn({
          loginIdentityId: anaAtGitHub,
          newUserId: UserId.make("u-2"),
          profile: renamedAna,
        }),
      ),
      Story.then(
        LoginIdentity.ref(anaAtGitHub),
        new ProfileCopied({ userId: UserId.make("u-1"), profile: renamedAna }),
      ),
      Story.replied({ userId: UserId.make("u-1"), signedUp: false }),
    ),
  );

  for (const [change, changed] of [
    ["handle", { ...anaProfile, handle: "ana-diaz" }],
    ["email", { ...anaProfile, email: "ana.diaz@example.com" }],
    ["email made private", { ...anaProfile, email: null }],
  ] satisfies ReadonlyArray<readonly [string, Profile]>)
    it.effect(`copies the profile again when its ${change} changed`, () =>
      story(
        Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
        Story.when(
          new SignIn({
            loginIdentityId: anaAtGitHub,
            newUserId: UserId.make("u-2"),
            profile: changed,
          }),
        ),
        Story.then(
          LoginIdentity.ref(anaAtGitHub),
          new ProfileCopied({ userId: UserId.make("u-1"), profile: changed }),
        ),
        Story.replied({ userId: UserId.make("u-1"), signedUp: false }),
      ),
    );

  it.effect("copies the profile again for a user whose profile was copied before handles", () =>
    story(
      Story.given(
        LoginIdentity.ref(anaAtGitHub),
        anaSignedUp,
        new ProfileCopied({ userId: UserId.make("u-1"), profile: anaBeforeHandles }),
      ),
      Story.when(
        new SignIn({
          loginIdentityId: anaAtGitHub,
          newUserId: UserId.make("u-2"),
          profile: anaProfile,
        }),
      ),
      Story.then(LoginIdentity.ref(anaAtGitHub), anaProfileCopied),
      Story.replied({ userId: UserId.make("u-1"), signedUp: false }),
    ),
  );

  it.effect("copies a profile for a user who signed up before profiles", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp),
      Story.when(
        new SignIn({
          loginIdentityId: anaAtGitHub,
          newUserId: UserId.make("u-2"),
          profile: anaProfile,
        }),
      ),
      Story.then(LoginIdentity.ref(anaAtGitHub), anaProfileCopied),
      Story.replied({ userId: UserId.make("u-1"), signedUp: false }),
    ),
  );

  it.effect("gives each login identity its own user", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
      Story.when(
        new SignIn({
          loginIdentityId: benAtGitHub,
          newUserId: UserId.make("u-2"),
          profile: benProfile,
        }),
      ),
      Story.then(
        LoginIdentity.ref(benAtGitHub),
        new UserSignedUp({ userId: UserId.make("u-2") }),
        new ProfileCopied({ userId: UserId.make("u-2"), profile: benProfile }),
      ),
      Story.replied({ userId: UserId.make("u-2"), signedUp: true }),
    ),
  );
});

describe("WhoAmI", () => {
  const actor: Actor = {
    userId: UserId.make("u-1"),
    client: { id: "c-cli", name: "noteit CLI" },
  };

  it.effect("answers with the signed-in actor and their profile", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
      Story.provide(CurrentActor, actor),
      Story.query(WhoAmI, {}, { ...actor, profile: anaProfile }),
    ),
  );

  it.effect("answers with the latest profile copied", () =>
    story(
      Story.given(
        LoginIdentity.ref(anaAtGitHub),
        anaSignedUp,
        anaProfileCopied,
        new ProfileCopied({ userId: UserId.make("u-1"), profile: renamedAna }),
      ),
      Story.provide(CurrentActor, actor),
      Story.query(WhoAmI, {}, { ...actor, profile: renamedAna }),
    ),
  );

  it.effect("answers without a handle or email for a profile copied before them", () =>
    story(
      Story.given(
        LoginIdentity.ref(anaAtGitHub),
        anaSignedUp,
        new ProfileCopied({ userId: UserId.make("u-1"), profile: anaBeforeHandles }),
      ),
      Story.provide(CurrentActor, actor),
      Story.query(WhoAmI, {}, { ...actor, profile: anaBeforeHandles }),
    ),
  );

  it.effect("leaves the profile out until the user signs in again", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp),
      Story.provide(CurrentActor, actor),
      Story.query(WhoAmI, {}, actor),
    ),
  );

  it.effect("never answers with another user's profile", () =>
    story(
      Story.given(LoginIdentity.ref(anaAtGitHub), anaSignedUp, anaProfileCopied),
      Story.provide(CurrentActor, { ...actor, userId: UserId.make("u-2") }),
      Story.query(WhoAmI, {}, { ...actor, userId: UserId.make("u-2") }),
    ),
  );
});

describe("a stored ProfileCopied", () => {
  const decode = Schema.decodeUnknownSync(Schema.toCodecJson(ProfileCopied));

  it("decodes without a handle or email, from before they were copied", () => {
    const event = decode({ _tag: "ProfileCopied", userId: "u-1", profile: anaBeforeHandles });
    expect(event.profile).toEqual(anaBeforeHandles);
  });

  it("decodes with a handle and email", () => {
    const event = decode({ _tag: "ProfileCopied", userId: "u-1", profile: anaProfile });
    expect(event.profile).toEqual(anaProfile);
  });
});
