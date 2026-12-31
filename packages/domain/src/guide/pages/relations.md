# Relations and what can move

- `AddBlocker` records that `blockerId` blocks `taskId`, both in the same project. While a blocker is open (not completed), `StartTask` and `CompleteTask` on the blocked task are rejected with `TaskIsBlocked`, which lists its `openBlockers`. Completing the blocker unblocks it; nothing else needs doing.
- To go past open blockers anyway, send the start or completion with `"force": true` and a `reason`. Without a reason it is rejected (`ForceNeedsReason`). The logged event lists the blockers it overrode in `overrodeBlockers`. Only force when the user says the blocker doesn't matter.
- A `blocks` that would make a cycle is rejected (`BlocksCycle`, with the `cycle`).
- A `blocks` that would make a completion cycle, a loop of blockers and subtasks, is rejected too (`CompletionCycle`), because a parent can't complete before its subtasks. So a subtask can't be blocked by its parent, by any task above it, or by a task that one of them blocks, directly or through other tasks.
- Completed tasks count in both checks, because they can be reopened.
- A parent can be blocked by its own subtask. You can complete that subtask as usual, but until its parent is in progress, starting it needs `force` and a `reason`, because that starts the parent too.
- `AddFollowUpOf` records that `taskId` exists because of another task in the same project (`of`), with a `kind`: `split`, `side effect` or `replaces`.
- `AddRelatesTo` links two tasks for context only, even across projects. Name the other task as `related: { "projectId": ..., "taskId": ... }`. Both tasks list the link, and either side can remove it.
- `blocks` and `followUpOf` can't cross projects (`TaskNotInProject`): use `relatesTo` for a task in another project.
- Add and remove a relation from the task it belongs to (the blocked task, the follow-up, either side of `relatesTo`); that task must not be completed, but the task at the other end may be. Adding one that reaches a completed task is a late note (`late: true`).
- `ReadyTasks` lists what can move now: open tasks (not in progress) with no open blocker and nothing they wait on. Use it to pick work. When a ready task has `openSubtasks`, look at those first: it can't be completed before them. They may lack the label you asked for, or be blocked, waiting or in progress: check before starting one. The parent may still have work of its own. Send `label`, a label's name in upper or lower case, to list only the ready tasks that have it, such as those an agent may start; a retired label works too, and an unknown name is rejected with the project's labels (`UnknownLabel`). `BlockedTasks` lists what is stuck, with each task's open blockers.

```sh
noteit api add-blocker --space-id <your userId> --project-id <project id> --task-id <blocked task id> --blocker-id <blocking task id> --source '{"sourceId":"<source id>"}'
noteit api complete-task --space-id <your userId> --project-id <project id> --task-id <task id> --force --reason "<why it can't wait>" --source '{"sourceId":"<source id>"}'
noteit api add-relates-to --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","related":{"projectId":"<other project id>","taskId":"<other task id>"},"source":{"sourceId":"<source id>"}}}'
noteit api ready-tasks --project-id <project id>
noteit api ready-tasks --project-id <project id> --label ready-for-agent
```

## Calls

### Commands

- `AddBlocker` (`taskId`, `blockerId`): one task blocks another. Adding one already there changes nothing.
- `RemoveBlocker` (`taskId`, `blockerId`): remove it.
- `AddFollowUpOf` (`taskId`, `of`, `kind`): a task follows up another.
- `RemoveFollowUpOf` (`taskId`, `of`): remove it.
- `AddRelatesTo` (`taskId`, `related`): link two tasks for context.
- `RemoveRelatesTo` (`taskId`, `related`): remove it.

### Queries

- `ReadyTasks`: tasks that can move now. It answers `{ tasks }`, each `{ taskId, title, priority, sectionId, parentId, labels, openSubtasks }`, with `labels` as names and `openSubtasks` as the ids of its subtasks, at any depth, that aren't completed. The tasks and their `openSubtasks` are in creation order.
- `BlockedTasks`: blocked tasks and blockers. It answers `{ tasks }`, each `{ taskId, title, status, sectionId, parentId, openBlockers }`; each blocker is `{ taskId, title, status }`.
