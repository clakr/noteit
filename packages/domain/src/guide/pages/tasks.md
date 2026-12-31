# Tasks

There is no `RenameTask`, `UpdateTask`, `GetTask` or `ListTasks`: rename or update a task with `EditTask`, get one with `TaskContext`, and list them with `ProjectOutline`.

noteit records when every write happens: the activity log has when a task was created and each edit, and `completion.at` has when it was completed. So a title, description or outcome needs no date of its own writing: read topic `writing`.

`CompleteTask` clears the task's waits and then its to asks, each logged as a `WaitingOnCleared` or `ToAskCleared` before the completion, and reopening the task doesn't bring them back. `ClearWaitingOn` and `ClearToAsk` still work on a completed task, flagged as a late note: read topic `people`.

`CreateTask` takes optional `labels`, the names of the project's labels to add. To change a task's labels later, use `AddLabel` and `RemoveLabel`: read topic `labels`.

`CompleteTask` takes an optional `resolution`: `done`, the default, when the task's work was done, or `notPlanned` when it was dropped without being done. Send `notPlanned` rather than writing "Not planned" in the outcome; an outcome is still allowed with either. `notPlanned` follows the same rules as `done`: open blockers or open subtasks still need `force` with a `reason`. `TaskContext` shows the resolution in `completion`, `ProjectOutline` and `RevisitsDue` on each completed task, and `Day` on each completion. Reopening clears it with the rest of the completion.

## Calls

### Commands

- `CreateTask` (`taskId`, `title`): create a task or subtask.
- `EditTask` (`taskId`): change its title or description.
- `MoveTask` (`taskId`): change its section or parent.
- `StartTask` (`taskId`): start it.
- `StopTask` (`taskId`, `reason`): stop one started by mistake.
- `CompleteTask` (`taskId`): complete it.
- `ReopenTask` (`taskId`): reopen it.
- `SetRevisit` (`taskId`, `revisitOn`): when to check it again.
- `SetTaskPriority` (`taskId`, `level`): set its priority.

### Queries

- `RevisitsDue` (`on`): tasks to check again.
- `UntriagedTasks`: tasks with no priority.

## Subtasks and their parents

A parent's status follows its subtasks:

- `CompleteTask` is rejected while the task has a subtask, at any depth, that isn't completed (`TaskHasOpenSubtasks`, listing `openSubtasks`). Complete those first. To go past them, send `"force": true` and a `reason`; the event lists them in `overrodeOpenSubtasks`. One `force` covers open blockers and open subtasks; a `TaskIsBlocked` on completion lists both.
- `CompleteTask` replies `{ "parentReady": … }`: `{ taskId, title }` of the completed task's parent when that parent isn't completed and now has no subtask, at any depth, that isn't completed; otherwise `null`. Only the direct parent is named. The parent isn't completed for you: if its own work is done, complete it with `CompleteTask`; otherwise leave it open.
- `StartTask` on a subtask also starts every open ancestor, up to the top. Ancestors already in progress stay as they are. If an ancestor it would start has an open blocker, the start needs `force` and a `reason`, as starting that ancestor would; that ancestor's event lists `overrodeBlockers`. Stopping a subtask leaves its ancestors in progress.
- A write that leaves a task that isn't completed under a completed ancestor reopens that ancestor: `ReopenTask` or `StartTask` on a subtask, `CreateTask` with a `parentId`, and `MoveTask`.
- `MoveTask` to a new parent is rejected with `CompletionCycle` when the task already can't complete before that parent, such as when the parent blocks it. Completed tasks count. A move to another section or to the top level is never rejected for this.
- Each automatic start or reopen is its own `TaskStarted` or `TaskReopened` in that ancestor's activity log, with `viaSubtaskId` naming the task your write was about, and your actor, `reason`, `source` and `session`.

## Why writes take spaceId and projectId

Reads such as `TaskContext` take a `taskId` alone, in full or as its first 8 characters. Writes take the full `taskId`, with `spaceId` and `projectId` too. A write goes to its project, and noteit picks the project from the write's own fields before anything can look the task up. See [ADR 0012](https://github.com/clakr/noteit/blob/main/docs/adr/0012-uuid-ids-and-a-task-index-per-space.md).
