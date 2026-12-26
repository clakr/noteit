# Relations and what can move

- `AddBlocker` records that `blockerId` blocks `taskId`, both in the same project. While a blocker is open (not completed), `StartTask` and `CompleteTask` on the blocked task are rejected with `TaskIsBlocked`, which lists its `openBlockers`. Completing the blocker unblocks it; nothing else needs doing.
- To go past open blockers anyway, send the start or completion with `"force": true` and a `reason`. Without a reason it is rejected (`ForceNeedsReason`). The logged event lists the blockers it overrode in `overrodeBlockers`. Only force when the user says the blocker doesn't matter.
- A `blocks` that would make a cycle is rejected (`BlocksCycle`, with the `cycle`).
- `AddFollowUpOf` records that `taskId` exists because of another task in the same project (`of`), with a `kind`: `split`, `side effect` or `replaces`.
- `AddRelatesTo` links two tasks for context only, even across projects. Name the other task as `related: { "projectId": ..., "taskId": ... }`. Both tasks list the link, and either side can remove it.
- `blocks` and `followUpOf` can't cross projects (`TaskNotInProject`): use `relatesTo` for a task in another project.
- Add and remove a relation from the task it belongs to (the blocked task, the follow-up, either side of `relatesTo`); that task must not be completed, but the task at the other end may be. Adding one that reaches a completed task is a late note (`late: true`).
- `ReadyTasks` lists what can move now: open tasks (not in progress) with no open blocker and nothing they wait on. Use it to pick work. `BlockedTasks` lists what is stuck, with each task's open blockers.

```sh
noteit api add-blocker --space-id <your userId> --project-id <project id> --task-id <blocked task id> --blocker-id <blocking task id> --source '{"sourceId":"<source id>"}'
noteit api complete-task --space-id <your userId> --project-id <project id> --task-id <task id> --force --reason "<why it can't wait>" --source '{"sourceId":"<source id>"}'
noteit api add-relates-to --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<task id>","related":{"projectId":"<other project id>","taskId":"<other task id>"},"source":{"sourceId":"<source id>"}}}'
noteit api ready-tasks --space-id <your userId> --project-id <project id>
```

## Subtasks and their parents

A parent's status follows its subtasks:

- `CompleteTask` is rejected while the task has a subtask, at any depth, that isn't completed (`TaskHasOpenSubtasks`, listing `openSubtasks`). Complete those first. To go past them, send `"force": true` and a `reason`; the event lists them in `overrodeOpenSubtasks`. One `force` covers open blockers and open subtasks; a `TaskIsBlocked` on completion lists both.
- `StartTask` on a subtask also starts every open ancestor, up to the top. Ancestors already in progress stay as they are. If an ancestor it would start has an open blocker, the start needs `force` and a `reason`, as starting that ancestor would; that ancestor's event lists `overrodeBlockers`. Stopping a subtask leaves its ancestors in progress.
- A write that leaves a task that isn't completed under a completed ancestor reopens that ancestor: `ReopenTask` or `StartTask` on a subtask, `CreateTask` with a `parentId`, and `MoveTask`.
- Each automatic start or reopen is its own `TaskStarted` or `TaskReopened` in that ancestor's activity log, with `viaSubtaskId` naming the task your write was about, and your actor, `reason`, `source` and `session`.

## Calls

- `AddBlocker`: adding one already there changes nothing.
- `ReadyTasks` answers `{ tasks }`, each `{ taskId, title, priority, sectionId, parentId }`, in creation order.
- `BlockedTasks` answers `{ tasks }`, each `{ taskId, title, status, sectionId, parentId, openBlockers }`; each blocker is `{ taskId, title, status }`.
