# Short task ids (2026-12-29)

[#173](https://github.com/clakr/noteit/issues/173), PR #177, merged as `clakr/noteit@6d87267`, deployed to prod on 2026-12-29 from `clakr/noteit@370a431`. People name a task by the first 8 characters of its id, so the task reads and the web app's task addresses take that. The decision is in [ADR 0012](../adr/0012-uuid-ids-and-a-task-index-per-space.md).

## Built
- **Lookup:** `indexedTasksMatching` finds the exact id first, then any full or short id that matches in either letter case. `taskLocator` answers the stored id, and the three reads use only that afterwards.
- **`ManyTasksMatch`:** lists each match's full `taskId` and title, in id order. Titles come from each task's own project.
- **`TaskIdOrShort`:** one checked string, because the CLI reads a union's flag as JSON and would turn `12345678` into a number. Every `TaskId` is also a `TaskIdOrShort`.
- **Web:** a short address is replaced by the full one, with no new history entry. The first reply is also cached under the full id, so the page doesn't load twice, but it never overwrites data already cached there.
- **Bad addresses:** `/tasks/homepage` says "This task doesn't exist." without calling the server.

## Judgement calls
- A task with exactly the id sent wins over one whose id differs only in letter case. Otherwise the two could never be told apart.
- `NoSuchTask` now holds a short id too, so its description covers both reads and writes.
- On a clash, the sidebar's project switcher says "Project didn't load", as it does for a task that doesn't exist.
- The pattern shown to agents ignores a UUID's version and variant, so it is looser than the check itself.
