# noteit wiki

The chief of staff's memory. These pages are a historical record: every claim is dated, and claims about code cite a commit. Decisions live in [`docs/design.md`](../design.md), [`GLOSSARY.md`](../../GLOSSARY.md) and [`docs/adr/`](../adr/). These pages record the research and history behind them.

## Decisions and history
- [Design grilling session (2026-12-17)](grilling-session-2026-12-17.md): corrections and preferences from the owner that shaped the design.
- [Switchover MVP spec grilling (2026-12-17)](spec-grilling-2026-12-17.md): answers to the spec's open questions, app-wide people, in progress, sign-in without Access, and removing private names.
- [Test data, the wipe and real data (2026-12-19)](data-wipe-2026-12-19.md): test data was wiped on 2026-12-20 and real data started; stored-state changes now need decode defaults, and the custom domain is added in place, never with destroy.
- [Deploying #8 and the R2 upload keys (2026-12-19)](deploy-2026-12-19.md): the first deploy since #3, why the R2 keys are a hand-made token in `.env`, backfill behaviour on deploy, and the deployed upload check.
- [Dry run of the switchover flow (2026-12-20)](switchover-dry-run-2026-12-20.md): #9's `TaskContext` deployed; a task created, given a Todoist-link note and evidence, completed and read back in one call; installing the Agent Skill with `npx skills`.
- [The callable guide, checked live (2026-12-20)](guide-2026-12-20.md): #29's `Guide` query over the CLI and both MCP protocols, and the server instructions that tell agents to call it first.
- [The read-only web app and browser sign-in (2026-12-22)](web-app-2026-12-22.md): #60's stack, the browser sign-in cookie, the judgement calls accepted at merge, and what was checked live; then the signed-out fix (#62), the sidebar (#63), the theme toggle (#65), profiles (#68), the handle and public email (#70), the breadcrumb with local dev (#73), hidden completed tasks with status icons (#75), image attachments with local uploads (#78, #82), note times with hidden out-of-date notes (#79), and tree state across Back and Forward (#80).
- [A parent's status follows its subtasks (2026-12-23)](parent-status-2026-12-23.md): #76 and #89 together; open subtasks block completion, starting a subtask starts and reopens its ancestors, ADR 0011 next to ADR 0002, and what the code review caught.
- [Task reads, start on read, and a shorter guide (2026-12-24)](reads-and-guide-2026-12-24.md): #87, #88, #92 and #90 deployed together; reads for a task, a read starting its task, the guide split into an index and topics, field descriptions capped at 100, the Effect annotation bug that hid descriptions over MCP, and the follow-up (#98) that keeps input-only descriptions out of replies.
- [Session filled from the cited source (2026-12-24)](session-from-source-2026-12-24.md): #91; a write with no `session` gets the CLI's, else a cited `session` or `agent` source's, over every transport.
- [Guide pages, UUID ids, reads by id, one-level URLs and slugs (2026-12-26)](ids-and-urls-2026-12-26.md): #102–#105 deployed together, then #106; guide pages as Markdown, UUID ids and a task index per space, reads that take ids alone while writes keep theirs, `/projects/<id>` and `/tasks/<id>`, the copy menu, the task index backfill, display-only slugs, the rule against writing dates into task text (#122), and siblings in `TaskContext` (#113).
- [Task family side pane (2026-12-27)](task-family-2026-12-27.md): #64; the task page main view as a briefing, the family tree in a right-hand pane or sheet, and the research behind a tree over a graph.
- [Markdown fields and task connections (2026-12-27)](markdown-and-connections-2026-12-27.md): the Family pane width (#127), Markdown rendering with Sätteri and the page labels (#114), and the Connections pane that replaced the family tree, with flat family lists, relation diagrams and why the tree-over-graph call was reversed (#115).
- [Sidebar switcher, calendar and days (2026-12-27)](sidebar-and-days-2026-12-27.md): the project switcher, sidebar calendar and placeholder day page (#116), marking active days (#120, #121), and the sidebar task tree with the calendar moved to the footer (#132).
- [Project tree order (2026-12-27)](tree-order-2026-12-27.md): #123; the tree sorted by what can move now, one shared order for the tree, sidebar and task page, and blocked and waiting markers.
- [Task activity (2026-12-27)](task-activity-2026-12-27.md): #85; the Activity section on the task page, old → new values replayed from the log, fallbacks for names the page can't load, and markers by event kind.
- [References on tasks (2026-12-27)](references-2026-12-27.md): #117; references as their own records on a task, with a link, files and a body that may copy the material, removed but kept, flagged late on completed tasks, and the attachment rules reused for their files.
- [CLI: add a reference with files (2026-12-27)](cli-reference-2026-12-27.md): #118; `noteit reference` uploads local files and adds a reference in one step, sharing its check and upload steps with `noteit attach`.
- [A task's references in the web app (2026-12-27)](task-references-2026-12-27.md): #119, folding in #136; the task page's References section with links, Markdown and files, removed references behind View options, and the attachment route serving reference files.
- [Day read (2026-12-27)](day-read-2026-12-27.md): #120; `Day` and `ActiveDays` across a space in the caller's timezone, a view per project, and why a view keyed by UTC date broke strong writes.
- [The day page (2026-12-28)](day-page-2026-12-28.md): #121; `/days/<date>` showing Created, Completed and Notes grouped by project, `status` added to `Day`'s created tasks, and active-day dots on the sidebar calendar.
- [Guide: the writing topic (2026-12-28)](writing-guide-2026-12-28.md): #128; a `writing` guide topic for readable Markdown, the date-of-write rule moved there, and every Markdown write pointing to it.
- [Guide: each call points to its topic (2026-12-28)](guide-topic-pointers-2026-12-28.md): #143; every call's description names its guide topic, and the `tasks` page says why writes take `spaceId` and `projectId`.
- [CompleteTask says when the parent is ready (2026-12-28)](parent-ready-2026-12-28.md): #144; `CompleteTask` replies `{ parentReady }` once the direct parent has nothing left open.
- [Completing a task clears its waits (2026-12-28)](complete-clears-waits-2026-12-28.md): #145; `CompleteTask` clears the task's waits, and `ClearWaitingOn` works on a completed task as a late note.
- [Not planned as a completion resolution (2026-12-28)](resolution-2026-12-28.md): #146; `CompleteTask` takes `resolution: done | notPlanned`, shown by `TaskContext`, `ProjectOutline`, `RevisitsDue` and `Day`.
- [Questions still to ask a person (2026-12-28)](to-ask-2026-12-28.md): #147; `AddToAsk`/`ClearToAsk`, cleared by a wait or completion, shown by `TaskContext`, `ProjectOutline` and `WaitingByPerson`.
- [Conventions topic (2026-12-28)](conventions-guide-2026-12-28.md): #148; an app-wide Guide topic with the owner's five tracking conventions.
- [Image dialog (2026-12-28)](image-dialog-2026-12-28.md): #155; note and reference images open in a dialog with previous, next and the arrow keys.
- [Notes in the activity timeline (2026-12-28)](notes-in-activity-2026-12-28.md): #156; notes show as cards in Activity, newest first and paged, with replaced notes collapsed and "Note replaced" links that jump to a card.
- [Lighter activity rows and the Details pane (2026-12-29)](lighter-activity-rows-2026-12-29.md): #161; the actor as an icon with a toggletip, the reason on its own line, cited sources as chips with their kind and range, and Requested by at the top of the side pane, renamed Details.
- [Guide version and the changes topic (2026-12-29)](guide-version-2026-12-29.md): #171; a `guideVersion` in every MCP reply, a `changes` topic with an entry per version, four more conventions, and how to change the guide.
- [ProjectOutline: leave out completed tasks (2026-12-29)](leave-out-completed-2026-12-29.md): #172; `leaveOutCompleted` and `completedLeftOut`, why a missing task id means completed, and when agents need completed tasks.
- [Short task ids (2026-12-29)](short-task-ids-2026-12-29.md): #173; how the lookup, `ManyTasksMatch` and `/tasks/<short id>` work, and why the input isn't a union.
- [Loops of blockers and subtasks (2026-12-29)](completion-cycle-2026-12-29.md): #174; what `CompletionCycle` rejects, how `AddBlocker` and `MoveTask` check for it, and how it shares a walk with `BlocksCycle`.
- [Sorting a project by creation date (2026-12-30)](project-sort-2026-12-30.md): #179; the created sorts, first as one flat list and then grouped under a heading per day, the Show choice that replaced "Show completed tasks", `createdAt` in `ProjectOutline`, and what other trackers do.
- [Labels (2026-12-30)](labels-2026-12-30.md): #183 (domain and agent side) and #184 (web), both built; why labels are needed, how other trackers handle them, what a review from another project changed, the calls and rejections, how the web app shows and filters labels, and judgement calls.
- [Copy task (2026-12-26)](copy-task-2026-12-26.md): the task page copies the title, project name and both ids instead of a bare task id.
- [Refetch on focus (2026-12-26)](refetch-on-focus-2026-12-26.md): the web app reads again when its window gets focus back, not only when its tab becomes visible.

## Research
- [Alchemy v2 and Alchemy Domain](alchemy-v2.md): version, building blocks, one Api served as MCP, CLI and HTTP, and its gaps.
- [Cloudflare MCP, OAuth and file uploads](cloudflare-mcp.md): Agents SDK v0.20, the OAuth provider split, and the state of MCP file uploads.
- [Agent interfaces](agent-interfaces.md): which clients render MCP Apps, and the options that work across harnesses.
- [MCP spike (2026-12-17)](spike-mcp-2026-12-17.md): one aggregate, a Story, toMcp vs createMcpHandler, and the contract test. All three worked. The open risk is the protocol version.
- [Harness MCP protocols (2026-12-17)](harness-protocols-2026-12-17.md): Claude Code and OpenCode send MCP 2026-07-28; Claude.ai sends only 2025-11-25 and expects OAuth discovery and client registration.
- [Serving legacy MCP clients, checked live (2026-12-19)](legacy-mcp-2026-12-19.md): #10's fallback deployed; Claude.ai and OpenCode connect and create projects; Claude Code skipped at the owner's request.
- [OAuth sign-in and the actor (2026-12-17)](oauth-2026-12-17.md): the OAuth provider, GitHub sign-in, open signup with per-user spaces, the CLI's sign-in, and what was checked locally.
- [Todoist usage survey (2026-12-17)](todoist-survey-2026-12-17.md): counts and patterns that back each pain point.
