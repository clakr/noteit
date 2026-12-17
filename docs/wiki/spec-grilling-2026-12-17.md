# Switchover MVP spec grilling (2026-12-17)

On 2026-12-17 the owner answered the open questions in the Switchover MVP spec ([clakr/noteit#1](https://github.com/clakr/noteit/issues/1)) over two grilling rounds. That same day they also asked that the public repo contain no client, project or people names. The history was rewritten, and `main` was force-pushed at `75f3c3d`. Background: the [MCP spike](spike-mcp-2026-12-17.md) and the [design grilling session](grilling-session-2026-12-17.md).

## Corrections the owner made to the agent's recommendations
- **People:** they aren't scoped to a project. One person can be involved in several projects. So people go in one app-wide directory, a second aggregate next to the per-project one ([ADR 0001](../adr/0001-one-aggregate-per-project.md)). A project refers to a person by id, and that is checked against the read side, not in the same transaction.
- **In progress:** the owner wants a status that shows a task is in progress, because it helps with long-running tasks. A task's status is `open`, `in progress` or `completed`, set by start and stop commands. Starting a blocked task is rejected unless forced. A task can be completed straight from `open`.
- **Sign-in:** no Cloudflare Access, because its settings apply to the whole account and not to one project (see [cloudflare-mcp](cloudflare-mcp.md)). Login providers must be easy to add. GitHub is the only one for now. Sign-in is limited to an allowlist of (provider, user id) pairs.
- **Link back to Todoist:** no dedicated field, since it would serve only the migration. `delegate-tasks` puts the link in a note, and [ADR 0003](../adr/0003-no-todoist-integration.md) stays as it is.

## The agent's recommendations the owner accepted
- **Scope:**
  - **In the MVP:** `followUpOf`/`relatesTo`, people and `requestedBy`, the blocked and waiting-by-person queries, and `taskContext`.
  - **Spec 2:** due dates, labels, and soft delete with restore.
  - **Spec 4:** the person and project context queries, HTTP/OpenAPI, and delegation stage (a).
- **Grants:** each one covers all projects.
- **CLI:** it signs in with the same OAuth flow, so there are no personal API tokens.
- **Cycles:** a `blocks` relation that would create a loop is rejected, checked within a project.
- **Ids:** all of them are derived from `commandId`. *Superseded later on 2026-12-17; see below.*
- **Follow-up dates on `waitingOn`:** stored and shown in queries. No reminders are sent.
- **toMcp:** used as it ships, with every write marked destructive and arguments nested under `input`.
- **Attachments:** 25 MB, images and PDFs. Upload URLs expire after 15 minutes. These numbers came from the agent.
- **Deploy:** the owner's Cloudflare account, on `workers.dev`.
- **Agent Skill:** `SKILL.md` lives in this repo, and other repos install it from `clakr/noteit`.
- **Fallback ticket:** the `createMcpHandler` fallback becomes a ticket only if the protocol check fails.

## Follow-up decisions (2026-12-17)
After the spec was updated, the owner settled two more points:
- **Ready query:** a task that is `in progress` is not ready. Ready means status `open`, not blocked and not waiting on anything.
- **Follow-up reminders:** the MVP sends no reminders for `waitingOn` follow-up dates. This is a limit of the MVP, not a permanent decision.

## Ids (2026-12-17, after #2)
Building #2 showed that ids can't be derived from `commandId`. An Alchemy Domain aggregate's `keyOf` sees only the command's input, so the id of a new project has to be in the input before the command is routed. The owner decided that **create commands take an id the client chooses, and a retry must resend the same `commandId` and the same id.**
- Alchemy keeps `commandId` receipts per aggregate instance (`@alchemy.run/domain` 2.0.0-beta.88). A resend with the same `commandId` and the same id returns the first receipt, and one with the same id but other input fails with `CommandIdReused`. The same `commandId` sent with a *different* id reaches another instance, which has no receipt for it, so it isn't caught. Guarding against that would need `keyOf` or a Decision to see `commandId`, and neither can, so the limitation is documented rather than guarded.
- #1, #4 and [`docs/design.md`](../design.md) were updated to match.
