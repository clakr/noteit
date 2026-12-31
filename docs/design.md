# noteit: design

The outcome of a grilling session on 2026-12-17. The words used here are defined in [`GLOSSARY.md`](../GLOSSARY.md).

## Why

noteit started as the owner's replacement for Todoist, and agents do most of the writing (76% of the owner's recent Todoist changes came from OpenCode). Since 2026-12-17 anyone can sign up, and each user has their own space ([ADR 0004](adr/0004-per-user-spaces-and-open-signup.md)). These are the Todoist pain points it fixes. Each one was checked against the owner's real Todoist account.

| Pain point in Todoist | What noteit does |
|---|---|
| Labels prefixed with a project name to fake project scope (`<Client> - <Person>`) | People, `requestedBy`, and labels that are scoped to a project |
| Comments used as a change log (about 55 of 152 are screenshots in "old → new" form) | An activity log kept apart from notes |
| The MCP can't upload files | Uploads to R2 through presigned URLs |
| Plain-text description | Markdown with a WYSIWYG editor |
| `Blocked by:` written in descriptions; one task was completed a day before its blocker, and another still says blocked after its blocker finished | First-class `blocks`, a hard stop |
| "Waiting on <collaborator> / others" sections | A `waitingOn` relation with a follow-up date |
| A subtask that's waiting gets promoted to top level with a "Parent effort" link | A subtask's section is independent of its parent's |
| `For <collaborator>:` / `FYI for <collaborator>:` comment prefixes | FYI notes that move from open to resolved |
| Rules enforced by hand or by an agent (requested by the client means P1) | Rules declared as data, which reject breaking writes |

## Interfaces

**Writes (agents first).** There is one Alchemy `Domain.Api`, served three ways:
- **remote MCP**, for chat apps and all harnesses
- a **CLI**, for coding agents in any harness
- **HTTP/OpenAPI**

**Guide.** How to use noteit is answered by a read-only `Guide` query on the same Api, so it is an MCP tool, `noteit api guide` and an HTTP route from one source in the domain package. With no `topic` it answers an index (how arguments nest under `input`, ids and retries, citing a source, and a map from each topic to when to read it and its calls); with a `topic`, such as `sources` or `rejections`, it answers that page, which lists its calls with their required fields ([#92](https://github.com/clakr/noteit/issues/92), [#102](https://github.com/clakr/noteit/issues/102)). Each page is a Markdown file in `packages/domain/src/guide/pages/`, the one to edit. `pnpm run guide:build` writes them into the committed `guide-pages.generated.ts` beside it, which the code imports, because plain Node (the CLI, and Alchemy loading `alchemy.run.ts`) can't import `.md`. A test fails while the generated file is out of step with the pages. `guide:build` also hashes every page except `changes` into a `guideVersion`, which every reply over MCP carries first and the MCP server instructions name, so an agent can tell that the guide changed and read topic `changes`, where each version has an entry; the CLI's replies don't carry it ([#171](https://github.com/clakr/noteit/issues/171)). Both MCP paths tell an agent on connect to call it first. A test fails if a call isn't listed on exactly one topic page and named under that topic on the index, if the newest `changes` entry isn't for the current version, or if the index grows past 10,000 characters or a topic page past 12,000.

**Auth.**
- OAuth, with a separate client for each agent, so that the actor is known on every write. A grant covers all of the signed-in user's projects.
- Signing in goes through login providers, and adding one should be easy. GitHub is the only provider for now.
- Signup is open: anyone with an account at a configured login provider gets a user the first time they sign in. Sign-in and client registration are rate limited.
- No Cloudflare Access: its settings apply to the whole Cloudflare account, not to one project.
- The CLI signs in with the same OAuth flow. There are no personal API tokens.
- The web app's browser signs in with the same login providers and gets an `HttpOnly` cookie, a **browser sign-in** that lasts a fixed 30 days ([ADR 0009](adr/0009-browser-sign-in-with-a-cookie-on-the-same-origin.md)).

**Files.** `UploadUrl` returns a presigned R2 upload URL, the agent PUTs the file to it, then attaches it to a note or a reference. The CLI's `noteit attach` (for a note) and `noteit reference` (for a new reference) do all three from local paths: each finds every file's type from its contents, checks every file against the same rules as the server before uploading any, and never prints the URL. An attachment is an image (PNG, JPEG, GIF, WebP) or a PDF of at most 25 MB, and an upload URL expires after 15 minutes ([ADR 0006](adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md)).

**Reads, in order:**
1. A web app (`packages/web`: React, TanStack Router and Query) with list, board, Waiting-by-person and the tree/timeline view. The Worker serves it on its own origin, and it reads through the CLI's typed RPC client ([ADR 0009](adr/0009-browser-sign-in-with-a-cookie-on-the-same-origin.md)).
2. **MCP Apps** UI (`io.modelcontextprotocol/ui`) inside Claude and ChatGPT. It does not render in Claude Code or OpenCode.
3. Later: a desktop app, desktop widgets and mobile. A PWA covers mobile and push reminders early on.

## Domain model

### Tasks and placement
- Projects contain sections, and sections contain tasks.
- A task has an optional parent. There is no depth limit.
- A task can be found from its id alone, in full or as its short task id, the first 8 characters: each user's task index says which project each of their tasks is in, and is written in the same write that creates the task ([ADR 0012](adr/0012-uuid-ids-and-a-task-index-per-space.md)). A task never moves to another project.
- A task's section is independent of its parent's, but the task must be in the same project.
- The description is Markdown.
- A description or a note is edited either whole (`EditTask`, `EditNote`) or with one find and replace per write (`ReplaceInDescription`, `ReplaceInNote`), so a small change doesn't resend the whole text. The text to find matches literally and case-sensitively, and must appear once unless every match is replaced. A note can't be left empty; a description can.
- A task's status is `open`, `in progress` or `completed`. Start and stop commands move a task between `open` and `in progress`, which helps with long-running tasks. A started task stays in progress while its work is parked, so stopping needs a reason, and a read logged for an open task starts it. A task can be completed straight from `open`.
- A parent's status follows its subtasks. Completing a task with a subtask that isn't completed is rejected unless forced with a reason. Starting a subtask starts its open ancestors, and a write that leaves a task that isn't completed under a completed ancestor reopens that ancestor. Each of these is its own event with `viaSubtaskId` ([ADR 0011](adr/0011-parent-status-follows-subtasks.md)).
- A task can have a due date. No recurring tasks in v1.
- Completing a task can carry an optional Markdown **outcome**: what came of it. It also carries a **resolution**, `done` (the default) or `notPlanned` for a task dropped without being done; not planned follows the same rules as done. The task keeps its completion, `{ at, outcome, revisitOn, resolution }`, until it is reopened, which clears it; earlier completions stay in the activity log. Tasks completed before completions were kept have `at: null`. An outcome can't be edited; a late note adds to it.
- Completing a task can also carry an optional **revisit** date (`revisitOn`, a calendar day): when to check the completed task again. `SetRevisit` sets or clears it on a task that is already completed, as a late note. **Revisits due** lists the completed tasks across the user's projects whose date is on or before a given day, earliest first; the agent passes today in the user's timezone. Nothing sends a reminder.
- Completed tasks can't be edited. Reopen a task to change it, and rules apply again from that point.
- Some things can still happen to a completed task: adding notes (and editing or replacing them, or changing their attachments), resolving FYIs, becoming the target of new relations, setting or clearing its revisit date, adding or removing references, removing a label, and clearing a wait or a to ask. Each of these is flagged as a late note: its event has `late: true`, and so does its entry in the completed task's activity log. A note written after its task was completed stays `late` in queries.
- Deleting a task is a soft delete. The history is kept and the task can be restored.

### Users
- A user is someone who signs in. Each user has their own space: their projects, people directory and activity log. No user can read or write another user's space.
- A project lives in the space of the user who created it. Every write to a project names that space, and one access check decides whether the actor may use it. For now only the space's user may; shared projects will widen that check to the project's members.
- Reads don't name a space: they read the actor's own. A task read (`TaskContext`, `TaskNotes`, `TaskActivityLog`) takes the task id alone, full or short, and finds its project in the actor's task index. When several tasks match a short id, it is rejected with the list of them. A project read takes the project id. Another user's task or project answers like one that doesn't exist.
- A user is created the first time someone signs in through a login provider.
- A user's profile, a display name and an avatar URL, is copied from the login provider on every sign-in and can't be edited in noteit. The avatar is hotlinked from the provider ([ADR 0010](adr/0010-profiles-copied-from-the-login-provider.md)).
- The actor of a write is a user, or one of that user's agent clients.
- A person is not a user.

### People
- People are entities, not labels.
- People belong to one user, not to a project, because one person can be involved in several of that user's projects. Each user has one directory, which is its own aggregate.
- A project refers to a person by id. The id is checked against the read side, not in the same transaction as the project's write: the Api's middleware reads the actor's own directory from the read side and hands it to the project's `decide`. A person who isn't in that directory, including another user's person, is rejected. The read side can trail a new person by a moment, so a person is created with strong consistency before a task refers to them.
- A task's `requestedBy` lists the people it is for or who asked for it. Its `toAsk` lists the people it has a question still to ask, which the task itself holds; it doesn't stop the task being ready.
- People are created, listed and found by name. They can't be renamed or removed yet.

### Priority
- The app default scale is `p1, p2, p3`, plus untriaged as the default for new tasks.
- A project can replace that with its own scale, e.g. a client project uses `high, low, future` plus untriaged.
- Cross-project views compare levels by position.
- Every task always has a level.
- Changing a scale is a single reprioritisation action. You choose either to map by position, or to reprioritise each task by hand. Tasks with no matching position always go through the reprioritise step.
- The Future section becomes the `future` level.

### Relations
- **`blocks`**: task to task, within one project. Completing or starting a blocked task is rejected unless the write is forced with a reason, and the override is logged: the event records the open blockers it went past. A task counts as blocked only while its blocker is open (open or in progress), so completing the blocker unblocks it and reopening the blocker blocks it again. A `blocks` relation that would create a cycle is rejected, whatever the status of the tasks in it. So is a new blocker or a new parent that would create a completion cycle, a loop of blockers and subtasks, because no task in it could complete without a forced override ([ADR 0011](adr/0011-parent-status-follows-subtasks.md)). The blocked task lists its blockers in `blockedBy`.
- **`waitingOn`**: from a task to a person or to free text. A task can wait on several at once. Each has an optional follow-up date (a calendar day), which is stored and shown in queries. The MVP sends no reminders. Waiting doesn't move a task: a waiting subtask stays under its parent. Adding a wait on a person clears their to ask on the task. Completing a task clears its waits and to asks, and reopening it doesn't bring them back.
- **`followUpOf`**: task to task, within one project. Its reason (`kind`, since `reason` is every write's own field) is one of `split`, `side effect` or `replaces`. A task can be a follow-up of several tasks, and it enforces nothing.
- **`relatesTo`**: task to task, with no direction. It is the only relation that can cross projects, and it enforces nothing. Both tasks list the other, recorded on both projects at once by a decision ([ADR 0005](adr/0005-relates-to-recorded-on-both-projects.md)).
- A relation is added and removed from the task it belongs to, which must not be completed. The task at its other end may be completed. Clearing a wait is the exception: it is allowed on a completed task, as a late note.
- Built-in queries: **ready** (status `open`, so not `in progress`; not blocked; not waiting on anything), **blocked**, and **waiting by person** (each person's waiting tasks that aren't completed, across the user's projects, soonest follow-up first, and the tasks with a question still to ask them, by project and task order).

### Notes
- A note is Markdown on one task, with an id the client chooses. Editing it keeps the previous body in the activity log.
- Queries show when each note was added and when its body was last edited, read from the commit times of its events in the task's activity log. Agents never write the date they wrote or edited a text into a note, a task's title or description, or an outcome; dates about other things still belong in it.
- A note that is out of date can be marked as replaced by a newer note on the same task (`ReplaceNote`). The old note keeps its body and its place, and shows `replacedBy`. Only a current note can replace one, and a replaced note can't be pointed at another, so replacements form chains without cycles.
- Plain notes can hold several attachments in one note. Files are attached when the note is written or later, and only after they were uploaded ([ADR 0006](adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md)).
- Deleting an attachment removes its file; the note keeps the attachment, marked deleted.
- No upload stays in storage unattached: a refused one is discarded at once, and storage expires any other a day after upload.
- FYI notes are addressed to one or more people from the user's directory and move from open to resolved, e.g. "What are the open FYIs for the collaborator?" followed by "Told them" (the resolution's `reason`). **Open FYIs** lists a person's open FYIs across the user's projects.
- More kinds of note (research, status, meeting minutes, evidence) are deferred until a need for them shows up.

### References
- A reference records material a task's work drew on: a title and any of a URL, files and a Markdown body, which may copy the material's exact words ([ADR 0013](adr/0013-references-keep-copies-sources-dont.md)). Its id is chosen by the client, and it belongs to one task.
- References can't be edited: remove one and add it again. Removing a reference deletes its files and keeps it, marked removed. Reference files are uploaded like attachments.

### Rules
- Rules are declarative data, so an agent can list them and explain them.
- A rule only ever **rejects**, with a message that says what to fix. Nothing is fixed automatically. The UI may pre-fill a suggested fix, but the server never changes anything itself.
- Rules apply to open tasks only.
- A rule can't be activated while any open task breaks it.
- Example: "`requestedBy` includes the client → priority `high`".

### Labels
- Each project defines its own labels, with a name, a description that says when to use it, a colour from a fixed set and optionally a group. Sharing labels between projects waits until there's a need.
- A task has at most one label from a group, and adding a second replaces the first.
- Agents name labels by their name. An unknown name is rejected, never created.
- Labels are retired, not deleted: tasks that have a retired label keep it.
- A label can be removed from a completed task, as a late note, but not added to one.
- The web app shows labels and filters by them. Agents make every change.

### Sources and reads
See [ADR 0008](adr/0008-typed-sources-with-reads-and-cursors.md).
- A source is an entity in the user's space, with an id the client chooses, a name and a kind. It links to projects and people.
- Kinds are a fixed union, and adding one needs a PR and a deploy. Email kinds (Gmail, Outlook) come later.
  - `whatsapp`: one group or chat. It has reads.
  - `meeting`: one meeting. No reads.
  - `session`: one harness session, when the owner told the agent what to do. No reads.
  - `agent`: one harness session, when the agent decided on its own. No reads.
  - `relayed`: one thing the owner relayed from outside noteit, such as a phone call. No reads.
- An agent creates its own `session` and `agent` sources, with the harness and session id, before its first write that cites them.
- `ChangeSourceKind` reclassifies a source. It is logged, the history is kept, and every write that cites the source shows the new kind. Stored events are never rewritten.
- A read is `{ from, to }` in timestamps, where `to` is the last message the agent actually saw. Every read is logged, including one that finds nothing.
- Reads and cursors are per source and per project. Two projects that read the same chat each have their own, and neither sees the other's reads.
- A project's cursor on a source is the furthest point read with no gaps. After a read of 12/15–12/20, the next intake resumes at 12/20.
- A read can be for one task in the project. It is logged and shown with the others, and the task lists it, but it doesn't move the cursor.
- Every write cites a source by id, as `source: { sourceId, from?, to? }`. A write without one is rejected, and so is one citing a missing source or another user's. Only the commands that manage sources may leave it out, so an agent can create its first source.
- A task cites only the range of the messages it came from, not the whole read, and reads don't list their tasks. Only a source with reads takes a range, with both ends or neither, and `from` can't be after `to`.
- The source doesn't need to be linked to the write's project.
- Everything that shows a citation shows the source's name and kind now, so a `ChangeSourceKind` shows on older writes.
- Older writes with a free-text `source` decode as a relayed citation that keeps the text. Older writes with no source decode as they are. Neither is rewritten.
- Messages aren't quoted in noteit. To find context, an agent re-reads the cited range in the chat.

### Activity log
- It is append-only. Every write is recorded, including rejected writes and forced overrides.
- A rejected write is kept in the space of the actor who sent it, so a write the access check refuses never lands in another user's space.
- Each entry has the **actor** and the **source** it cites, plus an optional **reason** and **session reference**. Agents give a reason when the why isn't obvious.
- A session reference is `{ harness, sessionId, parentSessionId? }`. A subagent gives `parentSessionId`, the session that started it. The CLI sends the harness session in an `x-noteit-session` header (OpenCode's, from `OPENCODE_SESSION_ID`); MCP requests carry no such header. A write is logged with the `session` it sends, which wins whole; else with the header's session; else, when it cites a `session` or `agent` source, with that source's `harness` and `sessionId`. `parentSessionId` is never filled.
- Adding or removing a relation shows in the logs of both its tasks, like "marked this as blocking" on both issues in GitHub. A `blocks` or `followUpOf` entry says which way the link points from that task (`blocked by` or `blocks`, `follow-up of` or `followed up by`) and names the other task. A rejected write and a forced override are logged only on the task they were sent for.
- Editing a description or a note keeps the previous version.
- Deleting an attachment removes the file but keeps the record that it existed.
- A late note is flagged in the log of the completed task it reached. A `blocks` or `followUpOf` added with a completed task at the other end is late for that task, not for the one it was added from.
- Context queries:
  - `taskContext`: the task with its completion (when it was completed, its outcome and its revisit date) while it is completed, its ancestors, subtree and siblings (the other subtasks of its parent), its relations and their status, its notes and open FYIs, and its paginated activity log.
  - Equivalents for a person and for a project.
  - `Day`: what happened in the space on one calendar day in a timezone the caller passes: the tasks created, every completion recorded and the notes added, each newest first, with titles, names, status and bodies as they are now. `ActiveDays` answers the days of a month that have any.
- The tree/timeline view is the subtask tree interleaved with events and notes, like `git log --graph`.

### Agents
- Agents keep their place in a chat with source reads and cursors, not a key/value store. These replace the "WhatsApp intake cursor" comment.
- **Delegation** comes in two stages:
  - (a) A playbook that works for any project, shipped as an MCP prompt or skill.
  - (b) A Delegation model that tracks agent runs: scoped → approved → in progress → needs you → done.

## Architecture

- **Alchemy v2** (`2.0.0-beta.x`, built on Effect), pinned. Expect breaking upgrades.
- **Alchemy Domain**, event-sourced:
  - **Aggregates:** one per project, so that blocks and rules are checked within a single consistency boundary, plus one people directory and one task index per user. Two writes span aggregates, each recorded by a decision: a `relatesTo` between two projects, on both ([ADR 0005](adr/0005-relates-to-recorded-on-both-projects.md)), and `CreateTask`, on the task's project and its space's task index ([ADR 0012](adr/0012-uuid-ids-and-a-task-index-per-space.md)). Each aggregate is a Durable Object, and the key of everything in a space starts with the space's id (the id of its user), so one user's ids never reach another user's objects ([ADR 0004](adr/0004-per-user-spaces-and-open-signup.md)).
  - **Read side:** queries and the tree/timeline view are views and projections.
  - **Ids:** every create command carries the id of what it creates (project, section, task, note, person and so on), chosen by the client, and `decide` never makes ids. Each is a UUID, so ids are unique across the app; any other id fails while the input is decoded, before any middleware, with "Send a UUID". Task reads also take a short task id, and answer anything else with "Send a full task id or its first 8 characters" ([ADR 0012](adr/0012-uuid-ids-and-a-task-index-per-space.md)). A retry must resend the same `commandId` and the same id. Ids can't be derived from `commandId`, because an aggregate's `keyOf` sees only the command's input; and `commandId` receipts are kept per aggregate instance, so the same `commandId` with a different id isn't caught as a retry.
- **Cloudflare:** Workers, Durable Objects, R2 for attachments ([ADR 0006](adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md); upload URLs are signed with a hand-made R2 token scoped to the attachments bucket) and the Todoist archive, and KV for OAuth. Deployed to the owner's Cloudflare account on `workers.dev`.
- **MCP:** `DomainAi.toMcp` as it ships: every write is marked destructive, and tool arguments are nested under `input`. One endpoint, `/mcp`, serves both protocols: 2026-07-28 requests go to `toMcp`, and legacy 2025-11-25 clients (Claude.ai) go to the Agents SDK's `createMcpHandler`, which answers from the same tools, so names, arguments, replies and rejections match ([ADR 0007](adr/0007-legacy-mcp-clients-served-through-the-agents-sdk.md)).
- **Guide and Agent Skill:** the guide's text lives in `packages/domain/src/guide/`, and the `Guide` query answers it. `skills/noteit/SKILL.md` lives in this repo, and other repos install it from `clakr/noteit`; it only says how to connect over MCP or the CLI, and to call `Guide`.
- **Layout:** `packages/domain`, `packages/server`, `packages/web`, and `alchemy.run.ts` at the root.

## Leaving Todoist

- noteit has no Todoist integration.
- While moving over, agents create the matching noteit task **when work starts**, and put the Todoist link and id in a note on it. There is no dedicated field, since it would only serve the move. They put notes and evidence into noteit, and complete the task in both places.
- New tasks are created only in noteit, as soon as v1 can create tasks, complete them and take evidence. The Waiting and Future sections are moved by hand.
- Before the Todoist account is deleted, an agent archives everything (JSON plus attachments) to R2, and noteit's Todoist links are rewritten to point at the archive.

## Delivery

Four specs, in this order:
1. **Switchover MVP** ([#1](https://github.com/clakr/noteit/issues/1)): projects, sections, tasks and subtasks; task status with start and stop; `blocks`, `waitingOn`, `followUpOf` and `relatesTo`; per-user people and `requestedBy`; notes, attachments and FYIs; the activity log; the default scale plus untriaged; the ready, blocked and waiting-by-person queries and `taskContext`; remote MCP and the CLI with its Agent Skill, behind OAuth.
2. **Rules and custom priority scales**, including reprioritisation, plus due dates, labels, and soft delete with restore.
3. **Web app**: list, board, Waiting-by-person, tree/timeline, and the WYSIWYG editor. First slice: read-only projects, project tree and task pages ([#60](https://github.com/clakr/noteit/issues/60)).
4. **The rest**: MCP Apps, delegation stages (a) and (b), the person and project context queries, HTTP/OpenAPI, and the Todoist archive.

Later, after the four specs: **shared projects**, where several users work on one project. The MVP doesn't build them, but its keys and access check leave room for them without moving data ([ADR 0004](adr/0004-per-user-spaces-and-open-signup.md)).

## Still open

- When to move to delegation stage (b).
- Subtasks of Todoist tasks moved over: decide when the case comes up.
- More kinds of note, and recurring tasks.
- noteit as the issue tracker for its own development (and maybe other repos) later on. For now, issues live in GitHub Issues.
