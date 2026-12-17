# The `delegate-tasks` skill and moving off Todoist

## What it is
- On 2026-12-17 the skill was in another repo, the client's storefront repo, as a project-local agent skill. It was not in noteit.
- **Picking work:** it sorts open tasks in one Todoist project into ready, needs-you, blocked and not-agent-work, deciding "blocked" by parsing `Blocked by` lines.
- **Running it:** it states the scope, waits for a go-ahead, and gives each task to its own background subagent.
- **Closing it:** it uploads screenshot evidence through the Todoist web UI with browse (there's no MCP upload), then completes the task.
- **Related docs:** `docs/agents/issue-tracker.md` in that repo, and the evidence rules in the owner's global AGENTS.md.

## Plan for the move (owner, 2026-12-17)
- noteit has no Todoist integration. See [ADR 0003](../adr/0003-no-todoist-integration.md).
- While moving over, `delegate-tasks` keeps reading Todoist. When work starts, it creates the matching noteit task with the Todoist link and id. It puts notes and evidence into noteit, then completes the task in both apps.
- New tasks go only into noteit once v1 can create tasks, complete them and take evidence. The Waiting and Future sections get moved by hand.
- Before the Todoist account is deleted, an agent archives it to R2, and noteit's Todoist links are rewritten to point at the archive.
- Removing the Todoist-specific `.md` files in the client's storefront repo is a separate final step. The owner chooses when.
- **Delegation in noteit comes in two stages:**
  - (a) A delegate playbook that works for any project, shipped through noteit's MCP, so other repos can use it.
  - (b) A Delegation model that tracks agent runs (scoped → approved → in progress → needs you → done).

## Open
- Whether subtasks of delegated Todoist tasks come across. The owner deferred this until it comes up.
