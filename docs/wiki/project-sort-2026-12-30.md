# Sorting a project by creation date (2026-12-30)

[#179](https://github.com/clakr/noteit/issues/179), PR #180, merged as `clakr/noteit@2ff7087`, not deployed yet. A project page can now show its oldest task that hasn't been started. Before, creation order only broke ties, and sections and nesting spread the candidates across the page.

## Decided
- **Sort:** View options offers "What can move now" (the default, [as before](tree-order-2026-12-27.md)), "Created: oldest first" and "Created: newest first". The created sorts show one flat list across all sections, with a row for each subtask.
- **Rows in the flat list:** status, title, blocked or waiting icon, section, parent task, and a date such as "Created 12 Mar 2026", with the age in a tooltip. The tree shows no dates.
- **Show:** "Open tasks" (the default), "Not started" and "All tasks" replace the "Show completed tasks" checkbox. "Not started" means status `open`, blocked and waiting tasks included. In the tree, a parent that doesn't match stays, muted, above a subtask that does, and starts expanded so the match is visible.
- **Active choices:** a line under the title names the choices that aren't the default, with "Reset".
- **`createdAt`:** each task in `ProjectOutline` has it, from the `DayActivity` view, so past tasks have it too. It is `null` until the view has caught up.
- **Unchanged:** the order of the sidebar and of the task page's subtask list.

## How it works
- `packages/web/src/project-view.ts` holds the choices, their labels, the URL (`sort=oldest|newest`, `show=not-started|all`) and which empty state applies. An unknown value, or an old `?completed=show`, gives the default view.
- The flat list keeps the order `ProjectOutline` answers in, or reverses it. It never compares `createdAt`, so a `null` can't move a task.
- `ProjectOutline` waits for `DayActivity` when a read sends `atLeast`. The CLI contract test covers that wait, because stories don't wait ([Day read](day-read-2026-12-27.md)).
- Each choice adds a history entry and carries the tree's expanded tasks with it. Changing Show also adds the parents that are only there for a subtask, at every depth. Changing only the sort doesn't, so a parent the user collapsed stays collapsed.
- A section whose top-level tasks are all hidden by the Show choice says "No tasks shown". A section without any says "No tasks".

## Research
- **Sorting within groups:** Todoist, TickTick, Linear, Plane and Asana mostly sort inside each section or group. That can't bring the one oldest task to the top, so the created sorts drop the groups.
- **One Show choice:** Nielsen Norman Group says checkboxes are for independent options. "Not started" and "completed" aren't independent, so they became one choice.
- **Visible dates:** for old items, a labelled date on the row works better than one in a tooltip. Only the age is in the tooltip.
- **Active sort:** Todoist shows the active sort with "Reset all", which the line under the title follows.
- **Time in status, left out:** a task's age since creation isn't how long it has waited, and the page doesn't claim it is.

## Judgement calls
- A row leaves out what its task doesn't have: a section, a parent or a known date. A subtask shows its own section, not its parent's.
- The date follows the browser's language and time zone, so its format varies.
- "No tasks left to start" replaces the tree even when the project has sections.
- In a created sort, "All tasks completed" also shows in a project with sections, and a project with sections but no tasks says "No tasks".
- The button under "All tasks completed" says "Show all tasks".
- A project with no sections or tasks shows neither View options nor the line of active choices.
- A collapsed section stays collapsed when Show changes, even with matches inside it.

## Review
- **Applied:** parents shown only for a subtask start expanded; "No tasks shown" told apart from "No tasks"; no dot between a row's section and parent, which could be left hanging at a line end; the URL types and active choices derived from one default; a test for a `null` `createdAt`.
- **Glossary:** "Open tasks" and "Not started" added.
- **Left out:** a test of the muted style, since tests don't check styling; an active-choices line on an empty project; some minor repetition.
