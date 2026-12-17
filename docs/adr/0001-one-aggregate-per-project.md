# One aggregate per project

Each project is a single Alchemy Domain aggregate (one Durable Object), so blocks, priority scales and rules are checked within one consistency boundary, without coordinating across aggregates. As a result, `blocks`, `waitingOn` and `followUpOf` can only link tasks in the same project. `relatesTo` may cross projects because it enforces nothing.

## Considered Options

- **One aggregate per task**: blocked checks and rule checks would need cross-aggregate Decisions on almost every write.
- **One aggregate for the whole app**: simplest, but it puts every write through one Durable Object, and it doesn't match how the owner's work is split.

## Consequences

Allowing blocking across projects later means adding Decisions that span aggregates, or merging projects.
