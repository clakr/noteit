# One aggregate per project

Each project is a single Alchemy Domain aggregate (one Durable Object), so blocks, priority scales and rules are checked within one consistency boundary, without coordinating across aggregates. As a result, `blocks`, `waitingOn` and `followUpOf` can only link tasks in the same project. `relatesTo` may cross projects because it enforces nothing.

**2026-12-17: a second aggregate for people.** People aren't scoped to a project, because one person can be involved in several projects. So people live in one app-wide directory, its own aggregate next to the per-project ones. A project refers to a person by id, and the id is checked against the read side, not in the same transaction. The read side can lag behind the directory, so that check is weaker than one made inside the project's own boundary.

**2026-12-17, later: one directory per user.** With per-user spaces ([ADR 0004](0004-per-user-spaces-and-open-signup.md)), each user has their own people directory, and every project and directory key starts with the id of the space it is in.

## Considered Options

- **One aggregate per task**: blocked checks and rule checks would need cross-aggregate Decisions on almost every write.
- **One aggregate for the whole app**: simplest, but it puts every write through one Durable Object, and it doesn't match how the owner's work is split.

## Consequences

Allowing blocking across projects later means adding Decisions that span aggregates, or merging projects.
