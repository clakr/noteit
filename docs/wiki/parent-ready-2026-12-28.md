# CompleteTask says when the parent is ready (2026-12-28)

[#144](https://github.com/clakr/noteit/issues/144), PR #150, merged as `clakr/noteit@1ccaeca`, deployed 2026-12-28 from `clakr/noteit@abfc4ab`. Domain only: `CompleteTask`'s reply and the `tasks` guide page.

## Built
- **Reply:** `CompleteTask` replies `{ parentReady }` instead of `null`. `parentReady` is the direct parent's `{ taskId, title }` when that parent isn't completed and has no subtask, at any depth, that isn't completed; otherwise `null`. The project aggregate computes it from the state after the `TaskCompleted` event (`parentReady` in `packages/domain/src/project/project.aggregate.ts`, reusing `openSubtasks`). Receipts store the reply, so a retry with the same `commandId` gets the same reply.
- **Parent stays open:** nothing completes the parent ([ADR 0011](https://github.com/clakr/noteit/blob/main/docs/adr/0011-parent-status-follows-subtasks.md) still applies).
- **Guide:** the `tasks` page describes the reply and tells agents to complete the parent with `CompleteTask` if its own work is done, and otherwise leave it open. The call's description mentions the reply too.

## Judgement calls
- **Only the direct parent:** completing a grandchild that was its parent's last open subtask names that parent, never the grandparent, which still has the open parent under it.

## Tests
- `packages/domain/test/parent-status.story.test.ts`, "CompleteTask's reply": the last open subtask names its parent; another open subtask at any depth gives `null`; no parent gives `null`; an already completed parent gives `null`; a grandchild names its direct parent, not the grandparent; a forced completion that leaves the task's own subtasks open gives `null`.
- A local CLI smoke run showed `{ "parentReady": null }` for the first of two subtasks and for a task with no parent, and the parent's id and title for the last subtask.
