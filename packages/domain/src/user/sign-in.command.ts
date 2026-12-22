import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LoginIdentityId } from "./login-identity.id.ts";
import { CopiedProfile, Profile } from "./profile.ts";
import { UserId } from "./user.id.ts";

export class UserSignedUp extends Domain.Event("UserSignedUp", {
  userId: UserId,
}) {}

export class ProfileCopied extends Domain.Event("ProfileCopied", {
  userId: UserId,
  profile: CopiedProfile,
}) {}

export class SignIn extends Domain.Command(
  "SignIn",
  {
    input: { loginIdentityId: LoginIdentityId, newUserId: UserId, profile: Profile },
    events: [UserSignedUp, ProfileCopied],
    rejects: [],
    reply: { userId: Schema.NullOr(UserId), signedUp: Schema.Boolean },
  },
  {
    description:
      "Find the user a login identity belongs to, creating one with newUserId on its first sign-in, " +
      "and copy the profile the login provider gave.",
  },
) {}
