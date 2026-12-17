# Per-user spaces and open signup

On 2026-12-17 the owner opened noteit to other people. Anyone with an account at a configured login provider (GitHub for now) gets a user the first time they sign in, with no allowlist. Each user has their own space: their projects, their people directory and their activity log. Nobody can read or write another user's space, and an OAuth grant covers all of one user's projects. This replaced the earlier design of one owner behind an allowlist of (provider, user id) pairs, because the owner wants other people to be able to sign up for themselves.

Every aggregate's key includes the user id (a project's key is the user id plus the project id the client chose), so two users can choose the same project id without meeting, and guessing or reusing someone else's id reaches nothing of theirs. An aggregate's `keyOf` sees only the command's input, not the request's context, so each command carries the user id in its input, and `decide` rejects it unless it matches the signed-in actor's user id. Agents learn their user id from a `WhoAmI` query.

A user is an identity at a login provider linked to a user id that noteit makes on first sign-in, so another login provider can later be linked to the same user. A person is still not a user.

## Considered Options

- **Keep the allowlist**: rejected, because other people must be able to sign up without the owner's help.
- **Check ownership only in `decide`, with app-wide keys**: one user's project id would block another user from choosing the same id, and every guess would reach another user's object even if it is then rejected.
- **Add the user id at the edge**, by rewriting each MCP and CLI request: it would tie tenancy to both wire formats, and `toMcp` would still list the field in each tool's schema.

## Consequences

- Sign-in and dynamic client registration are open to the internet, so both are rate limited.
- Every command and query from now on needs the user id, and every Story about one user's data needs a second user who can't reach it.
- Data written before this decision (none was deployed) would need its keys rewritten.
