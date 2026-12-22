import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LoginIdentity } from "./login-identity.aggregate.ts";
import { CopiedProfile } from "./profile.ts";
import { UserId } from "./user.id.ts";

export class UserProfile extends Domain.View("UserProfile", {
  from: [LoginIdentity],
  key: UserId,
  keyOf: { ProfileCopied: ({ event }) => event.userId },
  state: Schema.Struct({ profile: Schema.NullOr(CopiedProfile) }),
  initial: { profile: null },
  evolve: {
    ProfileCopied: (_, e) => ({ profile: e.profile }),
  },
}) {}
