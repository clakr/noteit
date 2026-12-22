import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LoginIdentity } from "./login-identity.aggregate.ts";
import { Profile } from "./profile.ts";
import { UserId } from "./user.id.ts";

export class UserProfile extends Domain.View("UserProfile", {
  from: [LoginIdentity],
  key: UserId,
  keyOf: { ProfileCopied: ({ event }) => event.userId },
  state: Schema.Struct({ profile: Schema.NullOr(Profile) }),
  initial: { profile: null },
  evolve: {
    ProfileCopied: (_, e) => ({ profile: e.profile }),
  },
}) {}
