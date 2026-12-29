# A parent's status follows its subtasks

A completed task could have subtasks that weren't completed: the parent was completed first, or a subtask was reopened, created or moved under it afterwards. And starting work on a subtask left its parent `open`, so agents had to start the parent by hand ([#76](https://github.com/clakr/noteit/issues/76), [#89](https://github.com/clakr/noteit/issues/89)).

Now a parent's status follows its subtasks, within the project's aggregate ([ADR 0001](0001-one-aggregate-per-project.md)):

- `CompleteTask` is rejected while the task has a subtask, at any depth, that isn't completed (`TaskHasOpenSubtasks`). A forced override with a reason gets past it, as with open blockers, and `TaskCompleted` records the subtasks it went past in `overrodeOpenSubtasks`.
- Starting a subtask starts every open ancestor, up to the top. If an ancestor it would start has an open blocker, the start needs a forced override, as starting that ancestor would.
- A write that leaves a task that isn't completed under a completed ancestor reopens every completed ancestor in the same write: reopening or starting a subtask, creating one, or moving a task under it.
- A read logged for an open task starts it the same way ([#88](https://github.com/clakr/noteit/issues/88)). If the task, or an ancestor it would start, has an open blocker, only the read is logged.
- A new blocker or a new parent that would make a completion cycle, a loop of blockers and subtasks, is rejected (`CompletionCycle`, [#174](https://github.com/clakr/noteit/issues/174)). A parent can't complete before its subtasks, nor a task before its blockers, so no task in the loop could complete without a forced override. Completed tasks count, so reopening one can't make a loop.

Each automatic start or reopen is its own `TaskStarted` or `TaskReopened` on the ancestor, with `viaSubtaskId` naming the task the write was about, and the write's actor, reason, source and session. So the changes stay explicit and traceable to an actor, which is what [ADR 0002](0002-rules-only-reject.md) protects. ADR 0002 applies to declared rules only; this is how task status works.

## Considered Options

- **Reject instead**: starting a subtask under an open parent, or reopening one under a completed parent, is rejected, and the writer starts or reopens the parents itself. It keeps every change in the writer's hands, but that is the manual step #89 asked to remove, and one subtask start would become several writes.
- **Cascading completion**: completing a parent completes its open subtasks. Work that wasn't done would show as completed, with no outcome of its own.
- **Keep it allowed**: no change, and views handle a completed parent with open subtasks. The web app already did so (#75), but every view and query would have to.

## Consequences

- One write can record events on several tasks, each in its own task's activity log.
- Stopping a subtask leaves its ancestors in progress.
- Data stored before this decision is left as it is: a completed parent may still have open subtasks, and an open parent may have a subtask in progress. Stored events are never rewritten.
- A forced completion can still leave open subtasks under a completed parent.
