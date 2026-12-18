import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export class LoginFailed extends Schema.TaggedError<LoginFailed>()("LoginFailed", {
  message: Schema.String,
}) {}

/** What the CLI keeps after signing in: its own OAuth client, and that client's tokens. */
export const Credentials = Schema.Struct({
  url: Schema.String,
  clientId: Schema.String,
  accessToken: Schema.String,
  refreshToken: Schema.NullOr(Schema.String),
  expiresAt: Schema.Number,
});
export type Credentials = typeof Credentials.Type;

/** Sends a request: `fetch` in the CLI, the Worker's handler in tests. */
export type Http = (request: Request) => Promise<Response>;

/** Where the browser comes back to after sign-in: a server on this machine's loopback address. */
export interface Loopback {
  readonly redirectUri: string;
  /** The query string the browser came back with. */
  readonly callback: Effect.Effect<URLSearchParams, LoginFailed>;
}

const Metadata = Schema.Struct({
  authorization_endpoint: Schema.String,
  token_endpoint: Schema.String,
  registration_endpoint: Schema.String,
});
const Registration = Schema.Struct({ client_id: Schema.String });
const Tokens = Schema.Struct({
  access_token: Schema.String,
  refresh_token: Schema.optionalKey(Schema.String),
  expires_in: Schema.optionalKey(Schema.Number),
});

const send = <S extends Schema.Top>(http: Http, request: Request, schema: S) =>
  Effect.tryPromise({
    try: async () => {
      const response = await http(request);
      const body: unknown = await response.json().catch(() => null);
      return { status: response.status, ok: response.ok, body };
    },
    catch: (cause) =>
      new LoginFailed({
        message: `Couldn't reach ${new URL(request.url).origin}: ${String(cause)}`,
      }),
  }).pipe(
    Effect.flatMap(({ status, ok, body }) =>
      ok
        ? Schema.decodeUnknownEffect(schema)(body).pipe(
            Effect.mapError(
              () => new LoginFailed({ message: `Unexpected answer from ${request.url}` }),
            ),
          )
        : Effect.fail(
            new LoginFailed({
              message: `${request.url} answered ${status}: ${JSON.stringify(body)}`,
            }),
          ),
    ),
  );

const form = (url: string, fields: Record<string, string>) =>
  new Request(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });

/** The access token's lifetime when the token response doesn't say (`expires_in`). */
const DefaultTokenLifetime = Duration.hours(1);
/** Entropy for the PKCE code verifier and the `state` value. */
const RandomValueBytes = 32;

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const random = () => base64Url(crypto.getRandomValues(new Uint8Array(RandomValueBytes)));

const challengeOf = (verifier: string) =>
  Effect.promise(() => crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))).pipe(
    Effect.map((digest) => base64Url(new Uint8Array(digest))),
  );

const toCredentials = (
  url: string,
  clientId: string,
  tokens: typeof Tokens.Type,
  now: number,
): Credentials => ({
  url,
  clientId,
  accessToken: tokens.access_token,
  refreshToken: tokens.refresh_token ?? null,
  expiresAt:
    now +
    Duration.toMillis(
      tokens.expires_in === undefined ? DefaultTokenLifetime : Duration.seconds(tokens.expires_in),
    ),
});

/**
 * Sign the CLI in with the same OAuth flow every agent uses: register its own
 * client, send the user to the browser to sign in, and take the tokens.
 */
export const login = Effect.fn("login")(function* (options: {
  readonly url: string;
  readonly http: Http;
  readonly loopback: Loopback;
  readonly openBrowser: (url: string) => Effect.Effect<void>;
  readonly now: Effect.Effect<number>;
}) {
  const { http, loopback } = options;
  const url = new URL(options.url).origin;
  const metadata = yield* send(
    http,
    new Request(`${url}/.well-known/oauth-authorization-server`),
    Metadata,
  );
  const { client_id: clientId } = yield* send(
    http,
    new Request(metadata.registration_endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "noteit CLI",
        redirect_uris: [loopback.redirectUri],
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      }),
    }),
    Registration,
  );
  const verifier = random();
  const state = random();
  const authorize = new URL(metadata.authorization_endpoint);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: loopback.redirectUri,
    code_challenge: yield* challengeOf(verifier),
    code_challenge_method: "S256",
    state,
    resource: `${url}/mcp`,
  }).toString();
  yield* options.openBrowser(authorize.toString());
  const params = yield* loopback.callback;
  const code = params.get("code");
  if (params.get("state") !== state)
    return yield* new LoginFailed({ message: "The sign-in came back with the wrong state." });
  if (code === null) {
    return yield* new LoginFailed({
      message: `Sign-in failed: ${params.get("error") ?? "no code came back"}`,
    });
  }
  const tokens = yield* send(
    http,
    form(metadata.token_endpoint, {
      grant_type: "authorization_code",
      code,
      redirect_uri: loopback.redirectUri,
      client_id: clientId,
      code_verifier: verifier,
      resource: `${url}/mcp`,
    }),
    Tokens,
  );
  return toCredentials(url, clientId, tokens, yield* options.now);
});

/** New tokens for signed-in credentials, from their refresh token. */
export const refresh = Effect.fn("refresh")(function* (options: {
  readonly credentials: Credentials;
  readonly http: Http;
  readonly now: Effect.Effect<number>;
}) {
  const { credentials, http } = options;
  if (credentials.refreshToken === null) {
    return yield* new LoginFailed({ message: "Signed out: run `noteit login` again." });
  }
  const metadata = yield* send(
    http,
    new Request(`${credentials.url}/.well-known/oauth-authorization-server`),
    Metadata,
  );
  const tokens = yield* send(
    http,
    form(metadata.token_endpoint, {
      grant_type: "refresh_token",
      refresh_token: credentials.refreshToken,
      client_id: credentials.clientId,
    }),
    Tokens,
  );
  return toCredentials(credentials.url, credentials.clientId, tokens, yield* options.now);
});
