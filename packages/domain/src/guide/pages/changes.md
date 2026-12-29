# Changes to this guide

What to do differently since you last read the guide, newest first. Each entry is headed by its `guideVersion` and its date.

- Read down to the version you last read. If you can't find it, read every entry.
- Do what each entry says, and read the topics it names, before your next write. An entry for a wording fix says there is nothing to do.
- A new call may not show in your tool list until you reconnect to the MCP server.

## `9e307176` (2026-12-29)

- **Watch `guideVersion`.** Every reply over MCP now starts with it. Remember the one you last read, and always return it from scripts. The index has the rule.
- **Follow four new conventions.** They cover subtask titles, where to file a task so it can't deadlock its blockers, saying who decided in an outcome, and adding a reference for a website or a file. Read topic `conventions`.

This first entry also sums up the changes of 2026-12-28:

- **Read the conventions.** How the user wants work tracked has its own topic. Read topic `conventions`.
- **Mark questions still to ask.** Use `AddToAsk`, not `AddWaitingOn`, until you have asked. `AddWaitingOn` then clears the to ask. Read topic `people`.
- **Complete dropped work as not planned.** Send `resolution: notPlanned` with `CompleteTask` instead of writing "Not planned" in the outcome. Read topic `tasks`.
- **Leave waits to `CompleteTask`.** Completing a task clears its waits and to asks, and reopening it doesn't bring them back. Read topic `people`.
- **Check `parentReady`.** `CompleteTask` answers it with the parent once the parent has no open subtask left. Complete the parent if its own work is done. Read topic `tasks`.
- **Write for a later reader.** Leave the date of the write out of what you write, and follow the new page on readable Markdown. Read topic `writing`.
- **Look up a day.** `Day` answers what happened on one day across all your projects, and `ActiveDays` which days of a month have anything. Read topic `activity`.
