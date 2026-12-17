# noteit: design

The outcome of a grilling session on 2026-12-17. The words used here are defined in [`GLOSSARY.md`](../GLOSSARY.md).

## Why

noteit replaces Todoist for one owner, and agents do most of the writing (76% of recent Todoist changes came from OpenCode). These are the Todoist pain points it fixes. Each one was checked against the owner's real Todoist account.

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
- a **CLI** with an **Agent Skill** (`SKILL.md`), for coding agents in any harness
- **HTTP/OpenAPI**

**Auth.**
- OAuth, with a separate client for each agent, so that the actor is known on every write.
- Personal API tokens for the CLI.

**Files.** The tool returns a presigned R2 upload URL, the agent PUTs the file, then attaches it to a note.

**Reads, in order:**
1. A web app (React and TanStack, tentative) with list, board, Waiting-by-person and the tree/timeline view.
2. **MCP Apps** UI (`io.modelcontextprotocol/ui`) inside Claude and ChatGPT. It does not render in Claude Code or OpenCode.
3. Later: a desktop app, desktop widgets and mobile. A PWA covers mobile and push reminders early on.

## Domain model

### Tasks and placement
- Projects contain sections, and sections contain tasks.
- A task has an optional parent. There is no depth limit.
- A task's section is independent of its parent's, but the task must be in the same project.
- The description is Markdown.
- A task can have a due date. No recurring tasks in v1.
- Completed tasks can't be edited. Reopen a task to change it, and rules apply again from that point.
- Some things can still happen to a completed task: adding notes, resolving FYIs, and becoming the target of new relations. Each of these is flagged as a late note.
- Deleting a task is a soft delete. The history is kept and the task can be restored.

### People
- People are entities, not labels.
- A task's `requestedBy` lists the people it is for or who asked for it.

### Priority
- The app default scale is `p1, p2, p3`, plus untriaged as the default for new tasks.
- A project can replace that with its own scale, e.g. a client project uses `high, low, future` plus untriaged.
- Cross-project views compare levels by position.
- Every task always has a level.
- Changing a scale is a single reprioritisation action. You choose either to map by position, or to reprioritise each task by hand. Tasks with no matching position always go through the reprioritise step.
- The Future section becomes the `future` level.

### Relations
- **`blocks`**: task to task, within one project. Completing or starting a blocked task is rejected unless the write is forced with a reason, and the override is logged. A task counts as blocked only while its blocker is open.
- **`waitingOn`**: from a task to a person or to free text. It has an optional follow-up date, which triggers a reminder.
- **`followUpOf`**: task to task, within one project. Its reason is one of `split`, `side effect` or `replaces`.
- **`relatesTo`**: task to task. It is the only relation that can cross projects, and it enforces nothing.
- Built-in queries: **ready** (open, not blocked, not waiting on anything), **blocked**, and **waiting by person**.

### Notes
- Plain notes can hold several attachments in one note.
- FYI notes are addressed to people and move from open to resolved, e.g. "What are the open FYIs for the collaborator?" followed by "Told them".
- More kinds of note (research, status, meeting minutes, evidence) are deferred until a need for them shows up.

### Rules
- Rules are declarative data, so an agent can list them and explain them.
- A rule only ever **rejects**, with a message that says what to fix. Nothing is fixed automatically. The UI may pre-fill a suggested fix, but the server never changes anything itself.
- Rules apply to open tasks only.
- A rule can't be activated while any open task breaks it.
- Example: "`requestedBy` includes the client → priority `high`".

### Labels
- Labels belong to a project by default, with app-wide labels as an option.
- They exist in the model only, with no UI until there's a need.

### Activity log
- It is append-only. Every write is recorded, including rejected writes and forced overrides.
- Each entry has the **actor**, plus an optional **reason**, **source** and **session reference**. Agents give a reason when the why isn't obvious.
- Editing a description or a note keeps the previous version.
- Deleting an attachment removes the file but keeps the record that it existed.
- Context queries:
  - `taskContext`: the task, its ancestors and subtree, its relations and their status, its notes and open FYIs, and its paginated activity log.
  - Equivalents for a person and for a project.
- The tree/timeline view is the subtask tree interleaved with events and notes, like `git log --graph`.

### Agents
- **Agent state**: a key/value store per project, with every write logged. It replaces the "WhatsApp intake cursor" comment.
- **Delegation** comes in two stages:
  - (a) A playbook that works for any project, shipped as an MCP prompt or skill. It generalises `delegate-tasks`.
  - (b) A Delegation model that tracks agent runs: scoped → approved → in progress → needs you → done.

## Architecture

- **Alchemy v2** (`2.0.0-beta.x`, built on Effect), pinned. Expect breaking upgrades.
- **Alchemy Domain**, event-sourced:
  - **Aggregate:** one per project, so that blocks and rules are checked within a single consistency boundary. Each aggregate is a Durable Object.
  - **Read side:** queries and the tree/timeline view are views and projections.
- **Cloudflare:** Workers, Durable Objects, R2 for attachments and the Todoist archive, and KV for OAuth.
- **Layout:** `packages/domain`, `packages/server`, `packages/web`, and `alchemy.run.ts` at the root.

## Leaving Todoist

- noteit has no Todoist integration.
- While moving over, `delegate-tasks` (in the client's storefront repo) creates the matching noteit task, with the Todoist link and id, **when work starts**. It puts notes and evidence into noteit, and completes the task in both places.
- New tasks are created only in noteit, as soon as v1 can create tasks, complete them and take evidence. The Waiting and Future sections are moved by hand.
- Before the Todoist account is deleted, an agent archives everything (JSON plus attachments) to R2, and noteit's Todoist links are rewritten to point at the archive.
- Final, separate step, done whenever the owner chooses: remove the Todoist-specific instructions in the client's storefront repo (`docs/agents/issue-tracker.md`, `delegate-tasks`, and the evidence rules in AGENTS.md).

## Still open

- The web framework (React + TanStack) is tentative.
- When to move to delegation stage (b).
- Subtasks of delegated Todoist tasks: decide when the case comes up.
- More kinds of note, and recurring tasks.
- noteit as the issue tracker for its own development (and maybe other repos) later on. For now, issues live in GitHub Issues.
