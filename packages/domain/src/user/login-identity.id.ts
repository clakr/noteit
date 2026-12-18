import * as Schema from "effect/Schema";

/** An account at a login provider, as `<provider>:<the provider's id for the account>`. */
export const LoginIdentityId = Schema.NonEmptyString.pipe(Schema.brand("LoginIdentityId"));
export type LoginIdentityId = typeof LoginIdentityId.Type;

export const loginIdentityId = (provider: string, accountId: string): LoginIdentityId =>
  LoginIdentityId.make(`${provider}:${accountId}`);
