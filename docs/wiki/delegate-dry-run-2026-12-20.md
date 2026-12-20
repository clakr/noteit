# Dry run of the delegate-tasks flow (2026-12-20)

Issue #9 added the `TaskContext` query (commit 9aaef4a) and asked for a dry run of the `delegate-tasks` flow ([delegate-tasks.md](delegate-tasks.md)) against the deployed Worker, to show the Switchover MVP is ready for the move off Todoist. The PR branch was deployed with `pnpm run deploy` on the same URL. Only the Worker changed: no view changed, so no backfill ran, and the deploy took 11.5 seconds.

## The run

A script drove the `noteit` CLI (`noteit api …`, the CLI's existing OAuth credentials) as `delegate-tasks` would, in a throwaway project named "Delegate dry run (delete me)". Every write carried a `session` reference, and the project, task and completion also a `reason`. Todoist wasn't touched: the link and id in the note are placeholders.

| Step | Call | Result |
| --- | --- | --- |
| Learn the space | `WhoAmI` | The user id, used as `spaceId` below. |
| Throwaway project | `CreateProject` (strong) | Created. |
| Work starts: the matching task | `CreateTask`, then `StartTask` (strong) | Created, then `in progress`. |
| Todoist link and id in a note | `AddNote` with `https://app.todoist.com/app/task/0000000000 (id 0000000000)` | Added. |
| Evidence | `UploadUrl` for a 75-byte PNG, PUT to the presigned R2 URL with its `content-type`, then `AddNote` with the attachment | The URL signed `content-type` and `content-length`, the PUT got HTTP 200, and the note was added with the file attached. |
| Close it | `CompleteTask` with a reason (strong) | `completed`. |
| Catch up | `TaskContext` | One read returned the project's name, the task (`completed`, not blocked, no ancestors or subtasks), both notes (the Todoist note, and the evidence note with `evidence.png`, `image/png`, 75 bytes, not deleted), no open FYIs, and an activity page of `TaskCreated`, `TaskStarted`, `NoteAdded`, `NoteAdded`, `FilesAttached`, `TaskCompleted` with a `null` cursor. |

- **A note written with attachments logs two entries.** `AddNote` with `attachments` records `NoteAdded` and then `FilesAttached`, so the log shows both.
- **A deploy outside a terminal needs `--yes`.** Run in the background, `pnpm run deploy` stopped at the plan with "Cannot prompt for approval in a non-interactive terminal. Nothing was changed". `pnpm run deploy --yes` deployed.
- **Throwaway project:** "Delegate dry run (delete me)" stays in the owner's space until the wipe ([data-wipe-2026-12-19.md](data-wipe-2026-12-19.md)).

## Installing the Agent Skill from another repo

The standard installer, [`npx skills`](https://github.com/vercel-labs/skills), was run in empty temporary folders with telemetry off:

- `npx skills add clakr/noteit -a opencode -y` found one skill, `noteit`, and copied it to `.agents/skills/noteit`. This installs `main`, so it was the skill from before #9, without `TaskContext`.
- `npx skills add https://github.com/clakr/noteit/tree/issue-9-task-context/skills/noteit -a opencode -y` installed the PR branch's skill, with `TaskContext`. Once the PR is merged, `npx skills add clakr/noteit` installs that version.

## Open

- Nothing was checked in a real `delegate-tasks` run in the client's storefront repo. That repo's skill still has to be changed to make these calls, and that is the next step of the move.
