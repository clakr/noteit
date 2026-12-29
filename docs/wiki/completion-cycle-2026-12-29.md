# Loops of blockers and subtasks (2026-12-29)

[#174](https://github.com/clakr/noteit/issues/174), PR #178, merged as `clakr/noteit@43fe40c`, deployed to prod on 2026-12-29 from `clakr/noteit@370a431`. noteit now rejects a write that would make a loop of blockers and subtasks, in which no task could be completed without `force`. The rule is in [ADR 0011](../adr/0011-parent-status-follows-subtasks.md).

## Built
- **`CompletionCycle`:** rejects `AddBlocker` and `MoveTask`. `cycle` starts at the task the write is about, and `needs` says what the next task is to this one: its `blocker` or its `subtask`.
- **One walk:** `completionPath` in `project.aggregate.ts` finds the path for both rejections. `BlocksCycle` follows blockers only; `CompletionCycle` follows blockers and subtasks. It visits each task once, so a stored loop can't hang it.
- **`AddBlocker`:** a blocker that is already there changes nothing, even inside a stored loop. Then it checks for `BlocksCycle`, then for `CompletionCycle`.
- **`MoveTask`:** checks only when the task gets a new parent. A move to another section or to the top level is never rejected for a loop.
- **Guide:** topics `conventions`, `relations`, `tasks` and `rejections`, with a `changes` entry.
- **Glossary:** Completion cycle. The convention now uses that name instead of "deadlock".

## Judgement calls
- `cycle` names the first loop found, following blockers before subtasks. It may not be the shortest one.
- A subtask that also blocks its parent shows as `blocker` in `cycle`.
- A parent blocked by its own subtask is accepted, because the subtask can be completed. Starting it needs `force` until the parent is in progress, and the guide says so.
- The descriptions of `AddBlocker` and `MoveTask` don't mention the check, as they don't mention `BlocksCycle` or `TaskUnderItself`. The rejection's own description says how to fix it.
