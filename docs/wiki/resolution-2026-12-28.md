# Not planned as a completion resolution (2026-12-28)

[#146](https://github.com/clakr/noteit/issues/146), PR #152, merged as `clakr/noteit@30a78a1`, deployed 2026-12-28 from `clakr/noteit@abfc4ab`. Domain only: `CompleteTask`, its reads and the guide pages.

## Built
- **Resolution:** `CompleteTask` takes an optional `resolution`, `done` (the default) or `notPlanned`, and `TaskCompleted` always records it. One shared `Resolution` schema lives in `packages/domain/src/task/resolution.ts`.
- **Rules:** `notPlanned` follows the same rules as `done`: open blockers or open subtasks still need `force` with a reason. An outcome is allowed with either. Reopening clears it with the rest of the completion.
- **Reads:** `TaskContext` shows it in `completion`; `ProjectOutline` per task while completed, else `null`; `RevisitsDue` next to `outcome`; `Day` on each completion, as that completion recorded it, even after a reopen (stored in the `DayActivity` view).
- **No migration:** events, task state and `DayActivity` rows saved before this read as `done`. Existing "Not planned: …" outcomes are left as they are.
- **Docs:** the `tasks`, `catch-up` and `activity` guide pages, the call descriptions, `GLOSSARY.md` (new Resolution entry; "Resolution" is off Outcome's _Avoid_ list) and `docs/design.md`.

## Judgement calls
- **Issue edited in triage:** it first listed `ProjectTasks`, which isn't an agent call (`ProjectOutline` is the per-project list), so triage dropped it and added `RevisitsDue`.
- **Old completions show `done`:** a completed task with no stored completion shows `done` in `ProjectOutline` and `RevisitsDue`, as `TaskContext` already did.

## Tests
- `packages/domain/test/completion.story.test.ts`: `notPlanned` is recorded; no resolution records `done`; an outcome is allowed with `notPlanned`; `TaskContext`, `ProjectOutline`, `RevisitsDue` and `Day` show it, reopening clears it, and `Day` keeps the completion's own after a reopen; an old `TaskCompleted`, task completion and `DayActivity` row without one read as `done`.
- A local CLI smoke run showed `notPlanned` in all four reads, `null` completion after a reopen, `Day` keeping `notPlanned`, and an invalid value rejected by the CLI.
