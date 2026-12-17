/** An account at a login provider: the provider's stable id for it, and a name to show. */
export interface LoginAccount {
  readonly id: string;
  readonly name: string;
}

/**
 * A service users sign in through, such as GitHub. The OAuth flow only knows
 * this interface, so adding a provider is adding one of these.
 */
export interface LoginProvider {
  /** Stable and URL-safe: it becomes part of every login identity, as `<id>:<account id>`. */
  readonly id: string;
  /** Shown on the sign-in button. */
  readonly name: string;
  /** Where to send the browser to sign in, with PKCE (S256). */
  readonly authorizeUrl: (options: {
    readonly state: string;
    readonly redirectUri: string;
    readonly codeChallenge: string;
  }) => string;
  /** Exchange the code the provider sent back for the account that signed in. */
  readonly identify: (options: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly redirectUri: string;
  }) => Promise<LoginAccount>;
}
