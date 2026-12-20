export interface LoginIdentity {
  readonly _tag: "SignedIn";
  readonly id: string;
  readonly name: string;
}

export interface LoginFailed {
  readonly _tag: "LoginFailed";
  readonly reason: string;
}

export interface LoginProvider {
  readonly id: string;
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
