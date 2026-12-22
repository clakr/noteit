import type { Profile } from "@noteit/domain/user/profile";
import * as Schema from "effect/Schema";

export const LoginProviderId = Schema.String.pipe(
  Schema.check(Schema.isPattern(/^[A-Za-z0-9._~-]+$/)),
  Schema.brand("LoginProviderId"),
);
export type LoginProviderId = typeof LoginProviderId.Type;

export interface LoginIdentity {
  readonly _tag: "SignedIn";
  readonly id: string;
  readonly profile: Profile;
}

export interface LoginFailed {
  readonly _tag: "LoginFailed";
  readonly reason: string;
}

export interface LoginProvider {
  readonly id: LoginProviderId;
  readonly name: string;
  readonly authorizeUrl: (options: {
    readonly state: string;
    readonly redirectUri: string;
    readonly codeChallenge: string;
  }) => string;
  readonly identify: (options: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly redirectUri: string;
  }) => Promise<LoginIdentity | LoginFailed>;
}
