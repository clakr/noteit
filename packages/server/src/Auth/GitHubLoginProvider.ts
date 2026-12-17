import * as Schema from "effect/Schema";
import type { LoginProvider } from "./LoginProvider.ts";

const TokenResponse = Schema.Union([
  Schema.Struct({ access_token: Schema.String }),
  Schema.Struct({ error: Schema.String, error_description: Schema.optionalKey(Schema.String) }),
]);
const GitHubUser = Schema.Struct({ id: Schema.Number, login: Schema.String });

const decodeToken = Schema.decodeUnknownPromise(TokenResponse);
const decodeUser = Schema.decodeUnknownPromise(GitHubUser);

/** Sign in with a GitHub OAuth App. It asks for no scopes: only the public profile. */
export const GitHubLoginProvider = (app: {
  readonly clientId: string;
  readonly clientSecret: string;
}): LoginProvider => ({
  id: "github",
  name: "GitHub",
  authorizeUrl: ({ state, redirectUri, codeChallenge }) => {
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", app.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("allow_signup", "true");
    return url.toString();
  },
  identify: async ({ code, codeVerifier, redirectUri }) => {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        client_id: app.clientId,
        client_secret: app.clientSecret,
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      }),
    });
    const token = await decodeToken(await tokenResponse.json());
    if ("error" in token) throw new Error(`GitHub sign-in failed: ${token.error}`);
    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token.access_token}`,
        "user-agent": "noteit",
      },
    });
    if (!userResponse.ok) throw new Error(`GitHub user lookup failed: ${userResponse.status}`);
    const user = await decodeUser(await userResponse.json());
    return { id: String(user.id), name: user.login };
  },
});
