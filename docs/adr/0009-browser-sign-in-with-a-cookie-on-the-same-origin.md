# Browsers sign in with a cookie on the same origin

The web app (`packages/web`) is a client-rendered React app that the Worker serves as static assets on its own origin. It reads through the same typed RPC endpoint as the CLI (`/mcp/rpc`). A browser signs in with the same login providers and user linking as agents. On success, the Worker stores a **browser sign-in** in KV and sets an `HttpOnly`, `Secure`, `SameSite=Strict` cookie that names it. On each RPC call, the Worker turns that cookie into the same `Actor` a bearer token produces, so queries, access checks and `NoAccess` behave exactly as they do for agents. A browser sign-in lasts a fixed 30 days; signing out deletes it from KV at once. It is called a browser sign-in, never a "session", because "session" already means an agent session (the `session` source kind and the session reference).

## Considered Options

- **The web app as an OAuth client of our own provider** (PKCE, token kept in the browser): it reuses the token flow, but the token sits in JavaScript where any injected script can read it, and the app needs refresh handling. Rejected for the simpler cookie, which JavaScript never sees.
- **A separate Worker or Pages project for the web app**: the cookie would need a cross-origin setup and CORS, and the custom domain would become two changes.

## Consequences

- Same origin is required: moving the web app elsewhere means revisiting this.
- A browser can't be signed out remotely except by deleting its sign-in from KV.
