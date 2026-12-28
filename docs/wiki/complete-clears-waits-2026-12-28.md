# Completing a task clears its waits (2026-12-28)

[#145](https://github.com/clakr/noteit/issues/145), PR #151, merged as `clakr/noteit@d12ce8c`, deployed 2026-12-28 from `clakr/noteit@abfc4ab`. Domain only: `CompleteTask`, `ClearWaitingOn` and the guide pages.

## Built
- **Completion clears waits:** `CompleteTask`, forced or not, records one `WaitingOnCleared` per wait still on the task, in `waitingOn` order, before `TaskCompleted`. Each clear carries the completion's actor, source, session and reason, and isn't flagged late. Reopening the task doesn't bring the waits back.
- **Late clears:** `ClearWaitingOn` works on a completed task and its `WaitingOnCleared` has `late: true`, which the task's activity log shows. `TaskIsCompleted` is off its rejections; `NotWaitingOn` still applies.
- **Docs:** the `tasks`, `people` and `notes` guide pages, both call descriptions, `GLOSSARY.md` (late note) and `docs/design.md` (`waitingOn`, late notes) say so.
- **No migration:** waits already stuck on completed tasks in prod are cleared with late `ClearWaitingOn` writes after the deploy.

## Judgement calls
- **"Late note", not "late write":** the issue said "late write", but the glossary's term for any flagged write on a completed task is late note, and other non-note calls (`AddBlocker`, references) already use it.

## Tests
- `packages/domain/test/waiting.story.test.ts`: two waits are cleared in order with the completion's attribution before `TaskCompleted`; no waits gives only `TaskCompleted`; a forced completion clears them too; a late `ClearWaitingOn` records `late: true` and the activity log shows it; `NotWaitingOn` still applies on a completed task; a reopened task has no waits.
- A local CLI smoke run showed the two clears logged before `TaskCompleted`, `TaskContext` with no waits, and `NotWaitingOn` for a clear after completion.
