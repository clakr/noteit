---
name: noteit
description: Track work in noteit, an agent-first task tracker, through its MCP server or the `noteit` CLI. Use to create, list, rename and organise projects and sections, to create, edit, move, start, stop, complete, reopen and prioritise tasks and subtasks, and to read a task's activity log. Explains that every call's arguments nest under `input`, and how to say why a write is made.
---

# noteit

noteit holds a user's projects. A project has sections (for categorising, never for status) and tasks. A task can have a parent task, at any depth, and sits in at most one section of its project; a subtask's section is independent of its parent's. The words used here are defined in noteit's `GLOSSARY.md`.

## Arguments nest under `input`

Every call takes its arguments inside an `input` object, never at the top level.

- **MCP:** call the tool with `{ "input": { ... } }`. Tools are named `AgentApi_<Call>_send` for commands and `AgentApi_<Call>_ask` for queries, such as `AgentApi_CreateTask_send` and `AgentApi_ListProjects_ask`.
- **CLI:** each call is a kebab-case subcommand of `noteit api`. Give the arguments as flags (`--space-id`, `--task-id`) or as one JSON object, nested under `input` the same way: `--json '{"input":{ ... }}'`.
- A call with no arguments still needs the empty `input`. With the CLI, `who-am-i` only works as `noteit api who-am-i --json '{"input":{}}'`.

```sh
noteit login --url <server url>                 # once per machine; opens the browser
noteit api who-am-i --json '{"input":{}}'
noteit api create-task --json '{"input":{"spaceId":"<your userId>","projectId":"<project id>","taskId":"<new id>","title":"Write the homepage copy"}}'
noteit api create-task --space-id <your userId> --project-id <project id> --task-id <new id> --title "Write the homepage copy"
```

The CLI prints the reply as JSON on stdout. A rejection is printed as JSON on stderr, and the command exits with code 1.

## Start here

1. Call `WhoAmI`. Its `userId` is your space's id: pass it as `spaceId` to every other call. You can only use your own space.
2. Call `ListProjects` to find the project a request belongs to, or `CreateProject` to start one.
3. Call `ProjectOutline` to see the project's sections and tasks, with their ids.

## Ids and retries

You choose the id of everything you create: `projectId`, `sectionId`, `taskId`. Use a fresh unique value, such as a UUID. To find ids later, call `ProjectOutline`.

To retry a create safely, resend the same `commandId` (the `--command-id` flag, or `commandId` next to `input` over MCP) and the same id. The retry is then the same write, never a duplicate. A new `commandId` with an id that already exists is rejected (`ProjectAlreadyExists`, `SectionAlreadyExists`, `TaskAlreadyExists`).

## Say why: reason, source and session

Every write (each call except `WhoAmI` and the queries) also takes three optional fields in `input`, which land in the activity log with the write:

- `reason`: why you're making the write, when it isn't obvious from the change itself.
- `source`: where the instruction came from, such as a message from a person on a date.
- `session`: your session reference, `{ "harness": "<harness name>", "sessionId": "<session id>" }`.

```sh
noteit api start-task --space-id <your userId> --project-id <project id> --task-id <task id> \
  --reason "Unblocked by the design review" --session '{"harness":"<harness name>","sessionId":"<session id>"}'
```

## Activity log

Every write is recorded with its actor (you, as your agent client) in an append-only activity log, rejected writes included. Read a task's log with `TaskActivityLog` before working on the task. It is separate from the task's description and doesn't hold notes.

- It answers `{ entries, cursor }`, oldest first. Each entry is `{ at, commandId, actor, reason?, source?, session?, outcome }`. `outcome` is `{ "_tag": "Applied", event }` with the event the write recorded (such as `{ "_tag": "TaskStarted", "taskId": ... }`), or `{ "_tag": "Rejected", command, rejection }` with the call that was refused and the rejection it got.
- Pages hold 50 entries. Pass `take` (at most 200) next to `input` for another size. If `cursor` isn't `null`, pass it as `after` for the next page: `{ "input": { ... }, "after": "<cursor>" }`, or `--after <cursor>` with the CLI.
- The log can trail a write by a moment. To read your own write at once, send the write with `"consistency": "strong"` next to `input` (`--consistency strong`); its reply then waits until the log has it, whether the write went through or was rejected.
- A write you make in another user's space is refused, and is logged in your own space, not in theirs.

## Calls

| Call | What it does |
|---|---|
| `WhoAmI` | Your `userId` and your agent client. |
| `ListProjects` | Your projects, oldest first, as `{ projects }`. |
| `ProjectOutline` | A project's structure as `{ project, sections, tasks }`: `project` is `{ id, name }`; `sections` are `{ id, name }` in order; `tasks` are flat, in creation order and including completed ones, each `{ id, title, status, priority, sectionId, parentId }`. A subtask names its parent in `parentId`. Descriptions aren't included. |
| `CreateProject`, `RenameProject` | Create or rename a project. |
| `CreateSection`, `RenameSection` | Create a section at the end of the project's sections, or rename one. |
| `ReorderSections` | Put the sections in a new order. `sectionIds` lists every section exactly once. |
| `CreateTask` | Create an open, untriaged task. `description` (Markdown), `sectionId` and `parentId` are optional; the parent must be in the same project. |
| `EditTask` | Change the `title`, the `description`, or both. The previous description is kept. |
| `MoveTask` | Change the task's `sectionId` or `parentId` within its project. Leave out what stays the same; `null` removes the section or the parent. |
| `StartTask`, `StopTask` | Move a task from `open` to `in progress`, and back. |
| `CompleteTask` | Complete a task that is `open` or `in progress`. |
| `ReopenTask` | Move a completed task back to `open`. A completed task can't be changed until it is reopened. |
| `SetTaskPriority` | Set the level to `p1`, `p2` or `p3` (most to least important). New tasks are `untriaged`. |
| `UntriagedTasks` | The project's untriaged tasks that aren't completed, as `{ tasks }`. |
| `TaskActivityLog` | A task's activity log, a page at a time: see "Activity log". |

## Rejections

A rejected call changes nothing (it is only recorded in the activity log) and answers with a typed rejection: a `_tag` plus the fields you need to fix the call. Fix it and send it again.

| Rejection | What to do |
|---|---|
| `NoAccess` | `spaceId` isn't yours. Use your `userId` from `WhoAmI`. |
| `NoSuchProject` | Check `projectId` with `ListProjects`, or create the project. |
| `NoSuchSection` | Use a section of the same project, or create it. |
| `NoSuchTask` | Check `projectId` and `taskId`. |
| `NoSuchParentTask` | The parent must be a task in the same project. Pick another, or leave `parentId` out. |
| `ProjectAlreadyExists`, `SectionAlreadyExists`, `TaskAlreadyExists` | Pick another id, or resend the original `commandId` if this was a retry. |
| `SectionOrderMismatch` | List every section exactly once. Its `sectionIds` holds the current order. |
| `TaskUnderItself` | A task can't be moved under itself or one of its subtasks. |
| `TaskIsCompleted` | Reopen the task with `ReopenTask` first. |
| `TaskNotOpen` | Only an open task can be started; this one is already in progress. |
| `TaskNotInProgress` | Only an in-progress task can be stopped. |
| `TaskNotCompleted` | Only a completed task can be reopened. |
| `LevelNotInScale` | Use one of the levels in its `scale`. |
| `NoSuchCursor` | Pass a `cursor` from an earlier page of the same log as `after`, or leave `after` out. |
| `Unauthorized` | Not signed in. With the CLI, run `noteit login --url <server url>`. |
