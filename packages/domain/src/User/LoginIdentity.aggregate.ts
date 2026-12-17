import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { LoginIdentityId } from "./LoginIdentity.id.ts";
import { SignIn, UserSignedUp } from "./SignIn.command.ts";
import { UserId } from "./User.id.ts";

export const LoginIdentityState = Schema.Union([
  Schema.TaggedStruct("New", {}),
  Schema.TaggedStruct("Linked", { userId: UserId }),
]);

export class LoginIdentity extends Domain.Aggregate("LoginIdentity", {
  id: LoginIdentityId,
  state: LoginIdentityState,
  initial: { _tag: "New" },
  commands: [SignIn],
  keyOf: (cmd) => cmd.loginIdentityId,
  decide: {
    SignIn: (identity, cmd) =>
      identity._tag === "New" ? [new UserSignedUp({ userId: cmd.newUserId })] : [],
  },
  evolve: {
    UserSignedUp: (_, e) => ({ _tag: "Linked" as const, userId: e.userId }),
  },
  reply: {
    SignIn: (identity, events) => ({
      userId: identity._tag === "Linked" ? identity.userId : null,
      signedUp: events.length > 0,
    }),
  },
}) {}
