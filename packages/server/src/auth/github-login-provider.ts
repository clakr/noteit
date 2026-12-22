import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { type LoginFailed, type LoginProvider, LoginProviderId } from "./login-provider.ts";

const TokenGranted = Schema.Struct({ access_token: Schema.String });
const TokenRefused = Schema.Struct({ error: Schema.String });
const GitHubUser = Schema.Struct({
  id: Schema.Number,
  login: Schema.NonEmptyString,
  name: Schema.NullOr(Schema.String),
  email: Schema.optionalKey(Schema.NullOr(Schema.String)),
  avatar_url: Schema.String,
});

const decodeToken = Schema.decodeUnknownOption(Schema.Union([TokenGranted, TokenRefused]));
const isGranted = Schema.is(TokenGranted);
const decodeUser = Schema.decodeUnknownOption(GitHubUser);

const failed = (reason: string): LoginFailed => ({ _tag: "LoginFailed", reason });

export const GitHubLoginProvider = (app: {
  readonly clientId: string;
  readonly clientSecret: Redacted.Redacted<string>;
}): LoginProvider => ({
  id: LoginProviderId.make("github"),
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
        client_secret: Redacted.value(app.clientSecret),
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
      }),
    }).catch(() => null);
    if (tokenResponse === null) return failed("GitHub couldn't be reached.");
    const token = decodeToken(await tokenResponse.json().catch(() => null));
    if (token._tag === "None") return failed(`GitHub answered ${tokenResponse.status}.`);
    if (!isGranted(token.value)) return failed(`GitHub refused the sign-in: ${token.value.error}.`);
    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token.value.access_token}`,
        "user-agent": "noteit",
      },
    }).catch(() => null);
    const user = decodeUser(await userResponse?.json().catch(() => null));
    if (user._tag === "None") return failed("GitHub didn't say who signed in.");
    const { id, login, name, email, avatar_url } = user.value;
    return {
      _tag: "SignedIn",
      id: String(id),
      profile: {
        name: name?.trim() || login,
        handle: login,
        email: email ?? null,
        avatarUrl: avatar_url,
      },
    };
  },
});
