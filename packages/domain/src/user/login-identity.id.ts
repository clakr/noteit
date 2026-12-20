import * as Schema from "effect/Schema";

export const LoginIdentityId = Schema.NonEmptyString.pipe(Schema.brand("LoginIdentityId"));
export type LoginIdentityId = typeof LoginIdentityId.Type;

export const loginIdentityId = (provider: string, accountId: string): LoginIdentityId =>
  LoginIdentityId.make(`${provider}:${accountId}`);
