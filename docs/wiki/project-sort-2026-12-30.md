# Sorting a project by creation date (2026-12-30)

[#179](https://github.com/clakr/noteit/issues/179), PR #180, merged as `clakr/noteit@2ff7087`; date headings in PR #181 (`clakr/noteit@de9d346`) and a wider gap in PR #182 (`clakr/noteit@16e9651`). All deployed to prod on 2026-12-30 from `clakr/noteit@16e9651`; every prod task had a `createdAt` afterwards. A project page can now show its oldest task that hasn't been started. Before, creation order only broke ties, and sections and nesting spread the candidates across the page.

The first version showed the created sorts as one flat list. "Date headings" below replaced that part; the sections before it describe the first version.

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

## Date headings
After the merge, the owner wanted the created sorts organised by date, the way the default sort is organised by section. This replaced the flat list, the date on each row and its age tooltip. The default sort, the Show choice, the URL and `ProjectOutline` stayed the same.

### Decided
- **Headings:** both created sorts group tasks under a heading for each day a task was created, in the browser's time zone, with the full date and its age: "Saturday, December 19, 2026 · 11 days ago". A day whose tasks are all hidden by the Show choice has no heading.
- **Rows:** as before, without the date. A subtask is listed under the day it was created.
- **Spacing:** the owner asked for more space between the date groups, then for double that (32px); rows within a day and the default tree keep theirs.
- **Collapsing:** a heading expands and collapses like a section, and starts expanded.
- **Unknown dates:** tasks whose `createdAt` is `null` go under "Date not known yet", in their place in the order.

### How it works
- `createdGroups` in `packages/web/src/project-view.ts` groups all the project's tasks in the order `ProjectOutline` answers in, then applies the Show choice and drops the empty groups, so Show can't move a group. Newest first reverses the days and the tasks in each.
- The collapsed days are in the history entry (`projectDaysCollapsed`), beside the tree's expanded tasks. Storing the collapsed ones means a new day starts expanded. Changing Show or the sort keeps them.
- The age counts calendar days, not 24-hour spans, so a task created late last night was created "yesterday".

### Judgement calls
- **A day is never split:** when a task with an unknown date falls between tasks of one day, that day stays whole and the unknown ones go next to it, on the later side.
- **Unknown dates share one collapsed state:** there can be several "Date not known yet" headings, with days between them. Collapsing one collapses all of them, so Show can't change it. When Show hides the day between two, they become one.
- **Age units:** days up to 29, then months of 30 days and years of 365, rounded down. No weeks, since "11 days ago" was the agreed example.
- **Dates are in English**, like the day page's. The first version's row dates followed the browser's language.
- When a heading wraps, the dot between the date and the age isn't shown.

### Review
- **Applied:** a collapsed "Date not known yet" stays collapsed when Show changes; known and unknown dates are separate kinds of group in the code; a test that a page left open past midnight turns "today" into "yesterday".
- **Left out:** a daylight saving test. The reviewer checked it by hand.
