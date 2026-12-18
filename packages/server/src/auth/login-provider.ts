/** Who signed in at a login provider: the provider's stable id for them, and a name to show. */
export interface LoginIdentity {
  readonly _tag: "SignedIn";
  readonly id: string;
  readonly name: string;
}

/** The provider didn't sign anyone in: it refused, or couldn't be reached. */
export interface LoginFailed {
  readonly _tag: "LoginFailed";
  readonly reason: string;
}

/**
 * A service users sign in through, such as GitHub. The OAuth flow only knows
 * this interface, so adding a provider is adding one of these.
 */
export interface LoginProvider {
  /** Stable and URL-safe: it becomes part of every login identity's id, as `<id>:<provider's id>`. */
  readonly id: string;
  /** Shown on the sign-in button. */
  readonly name: string;
  /** Where to send the browser to sign in, with PKCE (S256). */
  readonly authorizeUrl: (options: {
    readonly state: string;
    readonly redirectUri: string;
    readonly codeChallenge: string;
  }) => string;
  /** Exchange the code the provider sent back for the identity that signed in. */
  readonly identify: (options: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly redirectUri: string;
  }) => Promise<LoginIdentity | LoginFailed>;
}
