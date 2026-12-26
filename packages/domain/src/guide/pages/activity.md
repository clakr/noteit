# Activity log

Every write is recorded with its actor (you, as your agent client) in an append-only activity log, rejected writes included. Read a task's log with `TaskActivityLog` before working on the task. It is separate from the task's description and doesn't hold notes.

- It answers `{ entries, cursor }`, oldest first. Each entry is `{ at, commandId, actor, reason?, source?, session?, outcome }`, with `source` as "Say why: reason, source and session" on the index shows it. `outcome` is `{ "_tag": "Applied", event }` with the event the write recorded (such as `{ "_tag": "TaskStarted", "taskId": ... }`), or `{ "_tag": "Rejected", command, rejection }` with the call that was refused and the rejection it got.
- A late note's `Applied` outcome also has `late: true` in the log of the completed task it reached. For a `blocks` or `followUpOf` added with a completed task at the other end, that is the other task's log.
- A `blocks` or `followUpOf` change shows in the logs of both its tasks. Its `Applied` outcome then also has `link: { relation, taskId }`, saying how this task relates to the other one: `blocked by` or `blocks`, `follow-up of` or `followed up by`. A `relatesTo` change shows in both logs as its own event, naming the other task in `related`. A rejected write is logged only on the task it was sent for.
- Pages hold 50 entries. Pass `take` (at most 200) next to `input` for another size. If `cursor` isn't `null`, pass it as `after` for the next page: `{ "input": { ... }, "after": "<cursor>" }`, or `--after <cursor>` with the CLI.
- The log can trail a write by a moment. To read your own write at once, send the write with `"consistency": "strong"` next to `input` (`--consistency strong`); its reply then waits until the log has it, whether the write went through or was rejected.
- A write you make in another user's space is refused, and is logged in your own space, not in theirs.

## Calls

- `TaskActivityLog` (`taskId`): a task's log.
