# Activity log

Every write is recorded with its actor (you, as your agent client) in an append-only activity log, rejected writes included. Read a task's log with `TaskActivityLog` before working on the task. It is separate from the task's description and doesn't hold notes.

- It answers `{ entries, cursor }`, oldest first. Each entry is `{ at, commandId, actor, reason?, source?, session?, outcome }`, with `source` as "Say why: reason, source and session" on the index shows it. `outcome` is `{ "_tag": "Applied", event }` with the event the write recorded (such as `{ "_tag": "TaskStarted", "taskId": ... }`), or `{ "_tag": "Rejected", command, rejection }` with the call that was refused and the rejection it got.
- A late note's `Applied` outcome also has `late: true` in the log of the completed task it reached. For a `blocks` or `followUpOf` added with a completed task at the other end, that is the other task's log.
- A `blocks` or `followUpOf` change shows in the logs of both its tasks. Its `Applied` outcome then also has `link: { relation, taskId }`, saying how this task relates to the other one: `blocked by` or `blocks`, `follow-up of` or `followed up by`. A `relatesTo` change shows in both logs as its own event, naming the other task in `related`. A rejected write is logged only on the task it was sent for.
- Pages hold 50 entries. Pass `take` (at most 200) next to `input` for another size. If `cursor` isn't `null`, pass it as `after` for the next page: `{ "input": { ... }, "after": "<cursor>" }`, or `--after <cursor>` with the CLI.
- The log can trail a write by a moment. To read your own write at once, send the write with `"consistency": "strong"` next to `input` (`--consistency strong`); its reply then waits until the log has it, whether the write went through or was rejected.
- A write you make in another user's space is refused, and is logged in your own space, not in theirs.

## A day across your projects

`Day` answers what happened on one day across all your projects, by every actor: `{ tasksCreated, tasksCompleted, notesAdded }`, each newest first. `ActiveDays` answers which days of a month have anything in `Day`, as `{ days }`, ascending `YYYY-MM-DD`.

- Both take `timeZone`, the user's IANA timezone such as `Europe/Berlin`, and each day runs from midnight to midnight there. Nothing stores the user's timezone: pass it every time. `Day` takes `on` (`YYYY-MM-DD`); `ActiveDays` takes `month` (`YYYY-MM`).
- Each entry is `{ taskId, title, projectId, projectName, at }`, with `at` when the write was recorded. A created task and a completion add the task's `status` now, a completion also adds the `resolution` it recorded, and a note adds `noteId` and `body`. Titles, names, status and bodies are as they are now, not as they were that day.
- `tasksCompleted` has every completion recorded that day, even if the task was reopened later. A task created and completed the same day is in both lists.
- `notesAdded` has FYIs and late notes. A note counts on the day it was added; editing it later doesn't add it to another day.
- `Day` isn't paged. Like the activity log, it can trail a write by a moment.

```sh
noteit api day --on 2027-06-01 --time-zone Europe/Berlin
noteit api active-days --month 2027-06 --time-zone Europe/Berlin
```

## Calls

- `TaskActivityLog` (`taskId`): a task's log.
- `Day` (`on`, `timeZone`): what happened on a day.
- `ActiveDays` (`month`, `timeZone`): the days of a month with anything in `Day`.
