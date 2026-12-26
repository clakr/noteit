# Per-user spaces and open signup

On 2026-12-17 the owner opened noteit to other people. Anyone with an account at a configured login provider (GitHub for now) gets a user the first time they sign in, with no allowlist. Each user has their own space: their projects, their people directory and their activity log. Nobody can read or write another user's space, and an OAuth grant covers all of one user's projects. This replaced the earlier design of one owner behind an allowlist of (provider, user id) pairs, because the owner wants other people to be able to sign up for themselves.

A project lives in the space of the user who created it, and its key is the space's id (that user's id) plus the project id the client chose. So two users can choose the same project id without meeting, and reusing a project id someone else chose lands in your own space. A command that names another user's `spaceId` does reach that user's object, but the access check in `decide` refuses it before anything is written. An aggregate's `keyOf` sees only the command's input, not the request's context, so every command for a project carries its `spaceId`. One access check, in the Project subdomain, decides whether the signed-in actor may use that space; for now only the space's own user may. Agents learn their user id, which is their own space's id, from a `WhoAmI` query.

A user is an identity at a login provider linked to a user id that noteit makes on first sign-in, so another login provider can later be linked to the same user. The link from identity to user is the one aggregate outside any space. A person is still not a user.

## Future direction: shared projects

Shared projects, where several users work on one project, are planned after the MVP and not built yet. The design leaves room for them without moving data: a project keeps its creator's space in its key for good, a member reaches it by sending that `spaceId`, and the access check grows from "the space's user" to "the space's user or a member of the project", read from the project's own state.

## Considered Options

- **Keep the allowlist**: rejected, because other people must be able to sign up without the owner's help.
- **Project ids unique across the app, with access checked from the auth context**: the key would need no space, and a shared project would be addressed by its id alone. Rejected for now: with ids chosen by clients, one user's id could take an id another user wanted, and every guess would reach another user's object even if it is then refused. The cost of the choice made is that a project is addressed by two ids, and moving a project to another space would mean re-keying it.
- **Add the space at the edge**, by rewriting each MCP and CLI request: it would tie access to both wire formats, and `toMcp` would still list the field in each tool's schema.

## Consequences

- Sign-in and dynamic client registration are open to the internet, so both are rate limited.
- Every command on a space needs its `spaceId`, while reads use the signed-in user's space (see the note in [ADR 0012](0012-uuid-ids-and-a-task-index-per-space.md)), and every Story about one user's data needs a second user who can't reach it.
- Data written before this decision (none was deployed) would need its keys rewritten.
