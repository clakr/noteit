# Design grilling session (2026-12-17)

On 2026-12-17 the owner and an agent ran a grilling session that produced noteit's design. The outcome is in [`docs/design.md`](../design.md), [`GLOSSARY.md`](../../GLOSSARY.md) and ADRs [0001](../adr/0001-one-aggregate-per-project.md), [0002](../adr/0002-rules-only-reject.md) and [0003](../adr/0003-no-todoist-integration.md), as of `clakr/noteit@19b9926`. This page records the corrections and preferences that shaped those docs. They aren't obvious from the docs alone.

## Corrections the owner made to the agent's proposals
- **Rules:** the agent proposed rules that could either auto-fix or reject. The owner said not to rely on auto-fixes, so rules only reject. ([ADR 0002](../adr/0002-rules-only-reject.md))
- **Tasks that already break a new rule:** the agent proposed fixing them automatically. The owner chose to block activating the rule until those tasks are fixed.
- **Completed tasks:** the owner added that a completed task can't be edited. It has to be reopened, and rules apply again when it is. Notes, FYI resolutions and incoming relations added after completion are allowed, but flagged.
- **Priorities:** the agent proposed a fixed 4-level scale that projects could rename. The owner wanted an app default of `p1, p2, p3` that a project can drift away from (e.g. `high, low, future`). There's also an **untriaged** default, because the owner sees high, low and future as levels chosen on purpose, and "medium" didn't fit as one.
- **Changing a scale:** the owner wanted two options, map by position or reprioritise each task. Tasks with no matching position go through reprioritise.
- **Todoist:** the agent proposed a one-time import, then a bridge built into the server. The owner chose neither. Moving off Todoist is driven by agents through `delegate-tasks`, and noteit keeps only a link back. ([ADR 0003](../adr/0003-no-todoist-integration.md), [delegate-tasks](delegate-tasks.md))
- **Kinds of note:** the agent proposed seven, based on the [survey](todoist-survey-2026-12-17.md). The owner kept only `fyi` and plain notes, and will add more when a need shows up.
- **Relations:** the owner hadn't written `Related`, `Split from`, `Raised after` or `Replaces` as Todoist features. They were description conventions. These became `relatesTo` and `followUpOf` (with a reason).
- **Tree view:** no depth limit (the agent had said "up to 3").
- **Reasons on writes:** optional. Agents give one only when the why isn't obvious from the change.
- **Activity log:** the owner asked that every write be logged so agents have full context. This led to logging rejected writes, sessions and sources, and to the `taskContext` queries.

## Preferences stated
- Agents first, and portable across harnesses. Don't depend on OpenCode-only tools.
- People involved: the owner's client (the store owner) and a collaborator. The owner tells the collaborator about FYIs. "Categories" meant projects and sections.
- Frontend: React + TanStack, "not final".
- noteit might become an issue tracker later. On 2026-12-17, the repo's own issues lived in GitHub Issues on `clakr/noteit`, which the owner chose to make **public**.
- Name: `noteit`, the owner's idea, a play on "noted".

## Plan for what comes next (owner, 2026-12-17)
- **Spike first:** before any spec, a throwaway spike with one aggregate and one command served over MCP from a Worker, plus one Story test. It also compares Alchemy's `DomainAi.toMcp` with Cloudflare's `createMcpHandler`. Findings go in this wiki.
- **Four specs, in this order:**
  1. **Switchover MVP:**
     - projects, sections, tasks and unlimited subtasks
     - `blocks` and `waitingOn`, plus the ready query
     - notes with presigned-upload attachments, and FYI notes
     - the activity log
     - the default `p1`–`p3` scale plus untriaged
     - MCP and the CLI with its Agent Skill, behind OAuth
  2. **Rules and custom priority scales**, including reprioritisation.
  3. **Web app**: list, board, Waiting-by-person, tree/timeline.
  4. **The rest**: MCP Apps, agent state, delegation stage (b), and the Todoist archive.
- **Seams:** one main seam, the `Domain.Api` (commands and queries) tested in memory with Alchemy Stories, plus a thin contract test showing that MCP and the CLI expose the same Api.
- **Where to run it:** the spike and the specs run in later sessions, not the grilling session.
- The owner said they're running on limited tokens, so prefer lean workflows.

- Later on 2026-12-17, when asked for a spec, the owner chose to run the spike first. They confirmed the seams above for the Switchover MVP spec. The spike was delegated to a subagent and runs on branch `spike/mcp`, local only, with no deploys.

- Later on 2026-12-17, the Switchover MVP spec was published as [clakr/noteit#1](https://github.com/clakr/noteit/issues/1) (`ready-for-agent`), with 18 open questions. Most come from items in `docs/design.md` that the four-spec plan above doesn't assign to any spec: `relatesTo`/`followUpOf`, due dates, labels, soft delete, the context queries, HTTP, CLI tokens and delegation stage (a).

- Later on 2026-12-17, after the [spec grilling](spec-grilling-2026-12-17.md), #1 was broken into eight sub-issue tickets, #2–#9, all `ready-for-agent` with native blocking links. #2 is the MCP protocol check and blocks the rest. `spike/mcp` was pushed to `origin` at `2213fd9`.

- Later on 2026-12-17 the owner chose to run the tickets with the `implement` skill, not `implement-spec`. `implement-spec` wasn't installed locally (`~/.agents/skills/`), and the chief-of-staff skill refers to it anyway.

- Later on 2026-12-17, #2 was redone from scratch on branch `issue-2-redo`, using the `effect-ts`, Kit Langton `effect` and `alchemy-domain` skills. PR #11, the first attempt, was closed and its branch kept. The redo confirmed again that Claude.ai speaks only MCP 2025-11-25, so #10 (the `createMcpHandler` fallback) stands. Results: the harness protocols page added by the redo.

## Not yet done (as of 2026-12-17)
- No Alchemy scaffold yet. The next step proposed was `packages/domain` with event-sourced tests first.
- MCP served by Alchemy versus Cloudflare's `createMcpHandler` hasn't been compared. See [cloudflare-mcp](cloudflare-mcp.md). *Superseded later on 2026-12-17: compared in the [MCP spike](spike-mcp-2026-12-17.md).*
