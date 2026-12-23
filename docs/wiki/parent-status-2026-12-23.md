# A parent's status follows its subtasks (2026-12-23)

On 2026-12-23, [#76](https://github.com/clakr/noteit/issues/76) and [#89](https://github.com/clakr/noteit/issues/89) shipped together in PR #93, merged as `clakr/noteit@3153e67` and deployed to prod the same day. The decision is in [ADR 0011](../adr/0011-parent-status-follows-subtasks.md). This page records how it was settled and what came up along the way.

## Decided with the owner
- **Completing (#76):** refused while any subtask, at any depth, is open or in progress (`TaskHasOpenSubtasks`). One `force` with a reason covers both open blockers and open subtasks. `TaskCompleted.overrodeOpenSubtasks` records the subtasks it went past. Cascading completion and keeping it allowed were turned down.
- **Completed ancestors:** reopening, starting, creating or moving a task that isn't completed under a completed ancestor reopens every completed ancestor in the same write.
- **Starting (#89):** starting a subtask starts every open ancestor. An ancestor with an open blocker needs `force`. Stopping a subtask leaves its ancestors in progress.
- **Activity log:** each automatic start or reopen is its own `TaskStarted` or `TaskReopened`, with a typed `viaSubtaskId` rather than reason text, credited to the write's actor and source.
- **Not backfilled:** stored data that breaks the rule is left alone. There's no query for it, and the web display from #75 stays.
- **#88:** a read logged for a subtask will start its ancestors through the same helpers (`startedTask`, `startedAncestors`), which take no `force` fields.
- **Delivery:** both issues shipped in one PR.

## ADR 0002
Automatic starts and reopens go against the spirit of [ADR 0002](../adr/0002-rules-only-reject.md) ("rules only reject"). This only came up after #89 had been decided. The owner chose to keep the behaviour and add ADR 0011: ADR 0002 covers declared Rules only, and each automatic change is still its own event credited to an actor.

## Confirmed after the build
- When completing without `force` hits both open blockers and open subtasks, `TaskIsBlocked` also lists `openSubtasks`, so the first rejection names everything a force would go past.
- When starting fails because an ancestor is blocked, the rejection names that ancestor. The task's own blockers are checked first.
- **Event order:** the write's own event comes first, then each ancestor from the nearest up, with its reopen before its start.
- **Both need `force`:**
  - an ancestor reopened in the same write that blocks another ancestor being started
  - a parent blocked by its own subtask, when that subtask is started
- A move that only changes the section, under a completed ancestor, also reopens it. That can only happen with data stored before this change.
- The check for open subtasks stays a separate step before the shared override check, which is option (a). Merging the two would type `StartTask` as able to return `TaskHasOpenSubtasks`.

## Review
At first the chief of staff skipped the `implement` skill's `code-review` step to save tokens. The owner had that run anyway, and it found:
- "state" used where the glossary says "status"
- a helper that #88 couldn't reuse
- a missing note in `StopTask`'s description
- two untested cases
- duplication in the aggregate and repeats in the guide

All were fixed before merge. From now on, every step of a skill the owner invokes gets run, and skipping one needs the owner's approval first.

## Deploy
`pnpm run plan` showed one update to the Worker and no replacements. The deploy succeeded. On the first two asset checks, after ~45 s, a few hashed JS assets came back as `text/html`. A minute later, all 39 assets were served with the right type on two runs in a row. Nothing was tried live in prod: the web app and the CLI don't call start, complete or reopen, and test projects aren't created in prod.
