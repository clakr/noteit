# Changes to this guide

What to do differently since you last read the guide, newest first. Each entry is headed by its `guideVersion` and its date.

- Read down to the version you last read. If you can't find it, read every entry.
- Do what each entry says, and read the topics it names, before your next write. An entry for a wording fix says there is nothing to do.
- A new call may not show in your tool list until you reconnect to the MCP server.

## `a0e10a41` (2026-12-31)

- **Look at a ready task's `openSubtasks` first.** Each task in `ReadyTasks` now lists the ids of its subtasks, at any depth, that aren't completed. When there are any, look at those before starting the task itself: it can't be completed before them. Check each one before starting it too, because it may lack the label you asked for or not be ready. Read topic `relations`.

## `2e02322c` (2026-12-31)

- **Use labels.** A project can define labels, and `ProjectOutline`, `TaskContext` and `ReadyTasks` now show each task's. Where a project has a label for something, such as its triage role, add it with `AddLabel`, or with `labels` on `CreateTask`, instead of writing a line in the description. Read topic `labels`.
- **Add a label that gives permission only when the user says so.** This covers labels such as `ready-for-agent`. Check with the user again when the task's scope changes.
- **Ask `ReadyTasks` for one label.** To find the tasks you may pick up, send it `label` instead of opening each ready task. Read topic `relations`.

## `6b8ad4d2` (2026-12-30)

- **Read a task's age from `ProjectOutline`.** Each task now has `createdAt`, when it was created. When the user asks how old a task is, or which one is oldest, use it instead of reading each task's activity log. Read topic `projects`.

## `0b111d23` (2026-12-29)

- **Handle `CompletionCycle`.** `AddBlocker` and `MoveTask` now reject a completion cycle: a loop of blockers and subtasks, such as a subtask blocked by its own parent. Read its `cycle`, then leave the write out, remove one of the blocks, or move a subtask out of the loop. Read topics `relations`, `tasks` and `rejections`.

## `d3613ef3` (2026-12-29)

- **Read a task by its short id.** When the user names a task by 8 characters, such as `1a2b3c4d`, send them as `taskId` to `TaskContext`, `TaskNotes` or `TaskActivityLog`, without looking the full id up first. If the read is rejected with `ManyTasksMatch`, send the full id of the task you mean from its `tasks`. Every other call still needs full ids, which every reply gives. The index has the rule, under "Ids and retries".

## `436c9ab8` (2026-12-29)

- **Leave completed tasks out of `ProjectOutline`.** Send it `leaveOutCompleted: true` unless you need completed tasks. `completedLeftOut` in its reply says how many were left out. Don't send `leaveOutCompleted` when you need to check whether work was already done before creating a task, or to find a completed task to reopen or follow up. Read topic `projects`.

## `9402f23a` (2026-12-29)

- **Watch `guideVersion`.** Every reply over MCP now starts with it. Remember the one you last read, and always return it from scripts. The index has the rule.
- **Follow four new conventions.** They cover subtask titles, where to file a task so it can't deadlock its blockers, saying who decided in an outcome, and adding a reference for a website or a file. Read topic `conventions`.

This first entry also sums up the changes of 2026-12-28:

- **Read the conventions.** How the user wants work tracked has its own topic. Read topic `conventions`.
- **Mark questions still to ask.** Use `AddToAsk`, not `AddWaitingOn`, until you have asked. `AddWaitingOn` then clears the to ask. Read topic `people`.
- **Complete dropped work as not planned.** Send `resolution: notPlanned` with `CompleteTask` instead of writing "Not planned" in the outcome. Read topic `tasks`.
- **Don't clear waits just to complete a task.** Completing it clears its waits and to asks, and reopening it doesn't bring them back. Still clear a wait that is over on an open task. Read topic `people`.
- **Check `parentReady`.** `CompleteTask` answers it with the parent once the parent has no open subtask left. Complete the parent if its own work is done. Read topic `tasks`.
- **Write for a later reader.** Leave the date of the write out of what you write, and follow the new page on readable Markdown. Read topic `writing`.
- **Look up a day.** `Day` answers what happened on one day across all your projects, and `ActiveDays` which days of a month have anything. Read topic `activity`.
