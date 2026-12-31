# Catch up on a task

`TaskContext` gives everything about one task in a single read. Call it before you start working on a task, and again after a break.

```sh
noteit api task-context --json '{"input":{"taskId":"<task id>"}}'
```

It answers `{ project, task, ancestors, subtree, siblings, relations, notes, references, openFyis, reads, activity }`:

- `project` is `{ projectId, name }`.
- `task` is `{ taskId, title, description, status, priority, sectionId, parentId, labels, requestedBy, toAsk, blocked, completion }`. `labels` lists its labels in full, each `{ labelId, name, description, colour, group, retired }` (read topic `labels`). `toAsk` lists the people it has a question still to ask (read topic `people`). `blocked` is `true` while any task blocking it is still open.
- `completion` says how the task ended, in step with `status`: `{ at, outcome, revisitOn, resolution }` while it is `completed`, else `null`. `at` is when it was completed; `outcome` is the Markdown sent with `CompleteTask`, or `null` if none was; `resolution` is `done` or `notPlanned` (read topic `tasks`). `at` is `null` only for tasks completed before completions were kept. `revisitOn` is the day, `YYYY-MM-DD`, to check the task again, or `null`: send it with `CompleteTask`, or set or clear it later with `SetRevisit`. `RevisitsDue` lists the tasks due; nothing reminds anyone. Reopening clears the whole completion; earlier completions stay in the activity log. An outcome can't be edited: to add to it, write a late note.
- `ancestors` run from the top-level task down to its parent; `subtree` lists every subtask at any depth, flat, with `parentId`, in creation order; `siblings` are the other subtasks of its parent, in creation order, empty for a top-level task. Each is `{ taskId, title, status, priority, sectionId, parentId, labels }`, with `labels` as names.
- `relations` is `{ blockedBy, blocks, followUpOf, followedUpBy, relatesTo, waitingOn }`. Each related task comes with its `title` and `status`, so you can tell an open blocker from a completed one; follow-ups also have their `kind`, and `relatesTo` entries their `projectId`. `waitingOn` lists `{ on, followUpOn }`.
- `notes` are all its notes, as `TaskNotes` gives them, each with `addedAt` and `editedAt`; `openFyis` are the ones that are FYIs still open.
- `references` are the material its work drew on, each `{ referenceId, title, url, body, files, late, removed }`; a removed one stays, with `removed: true` (read topic `references`).
- `reads` are the reads logged for this task, each `{ sourceId, from, to, at }`, ordered by `from`.
- `activity` is the first page of `TaskActivityLog` (50 entries, oldest first) as `{ entries, cursor }`. If `cursor` isn't `null`, pass it as `after` to `TaskActivityLog` for the rest.

## Calls

- `TaskContext` (`taskId`): everything about a task.
