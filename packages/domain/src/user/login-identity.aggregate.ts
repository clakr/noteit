import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LoginIdentityId } from "./login-identity.id.ts";
import { CopiedProfile, sameProfile } from "./profile.ts";
import { ProfileCopied, SignIn, UserSignedUp } from "./sign-in.command.ts";
import { UserId } from "./user.id.ts";

export const LoginIdentityState = Schema.Union([
  Schema.TaggedStruct("New", {}),
  Schema.TaggedStruct("Linked", { userId: UserId, profile: Schema.optionalKey(CopiedProfile) }),
]);

export class LoginIdentity extends Domain.Aggregate("LoginIdentity", {
  id: LoginIdentityId,
  state: LoginIdentityState,
  initial: { _tag: "New" },
  commands: [SignIn],
  keyOf: (cmd) => cmd.loginIdentityId,
  decide: {
    SignIn: (identity, cmd) => {
      if (identity._tag === "New")
        return [
          new UserSignedUp({ userId: cmd.newUserId }),
          new ProfileCopied({ userId: cmd.newUserId, profile: cmd.profile }),
        ];
      if (identity.profile !== undefined && sameProfile(identity.profile, cmd.profile)) return [];
      return [new ProfileCopied({ userId: identity.userId, profile: cmd.profile })];
    },
  },
  evolve: {
    UserSignedUp: (_, e) => ({ _tag: "Linked" as const, userId: e.userId }),
    ProfileCopied: (identity, e) =>
      identity._tag === "Linked" ? { ...identity, profile: e.profile } : identity,
  },
  reply: {
    SignIn: (identity, events) => ({
      userId: identity._tag === "Linked" ? identity.userId : null,
      signedUp: events.some((event) => event._tag === "UserSignedUp"),
    }),
  },
}) {}
