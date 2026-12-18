import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LoginIdentityId } from "./login-identity.id.ts";
import { UserId } from "./user.id.ts";

export class UserSignedUp extends Domain.Event("UserSignedUp", {
  userId: UserId,
}) {}

export class SignIn extends Domain.Command(
  "SignIn",
  {
    input: { loginIdentityId: LoginIdentityId, newUserId: UserId },
    events: [UserSignedUp],
    rejects: [],
    reply: { userId: Schema.NullOr(UserId), signedUp: Schema.Boolean },
  },
  {
    description:
      "Find the user a login identity belongs to, creating one with newUserId on its first sign-in.",
  },
) {}
