# Task family side pane (2026-12-27)

[#64](https://github.com/clakr/noteit/issues/64) shipped as PR #125, merged as `clakr/noteit@7afedbc`. It builds on `siblings` in `TaskContext` (#113).

Later: PR #127 (`clakr/noteit@fd6e8ee`) widened the pane to 20rem (`w-80`). Then #115 (`clakr/noteit@9ecae2a`) replaced the pane with "Connections": flat Parent, Siblings and Subtasks lists plus relation diagrams, and removed `task-family.tsx`. See [Markdown fields and task connections](markdown-and-connections-2026-12-27.md).

## Decided
- **Main view:** the task page's main view is a briefing of the task: title, description and notes. The family is not in it.
- **Side pane:** on wide screens (Tailwind's `lg` and up), an always-open "Family" pane on the right, modelled on shadcn's `sidebar-15` block. On narrow screens, a "Family" button in the task header opens the same tree in a sheet from the right. A task with no parent and no subtasks gets neither.
- **Tree:** the immediate parent at the root, then the task itself (marked current, not a link), then its sibling tasks; the task's subtasks nest under it at every depth. A top-level task is the root itself. The breadcrumb already shows the full ancestor chain. Every other row shows its status and links to its page. Completed tasks show like any other. It starts fully expanded and rows can collapse. Order is creation order until #123, which will apply its sort here too (noted on #123).
- **Not decided here:** whether relations join the pane is under To settle in #115. The family is not shown on the project page.

## How it's built
- The task route sets `staticData.sidePane`. The `_signed-in` layout renders the deepest match's pane next to the main column, inside the same `SidebarProvider`.
- The breakpoint lives in one place, `packages/web/src/hooks/use-wide-screen.ts`, which the tests' `matchMedia` mock also uses. The pane isn't rendered on narrow screens, rather than hidden with CSS.
- The tree is `packages/web/src/components/task-family.tsx`, on the same ui-sdk Tree as the project tree. The chevron sits inside the parent row's link: ui-sdk's indicator press calls `preventDefault`, and TanStack's `Link` skips default-prevented clicks, so clicking it collapses the row without navigating. A test covers this.

## Research
The owner asked for the comparison the issue named after the first build. It was done before merging:
- **Graph vs tree:** none of the task tools surveyed (Linear, Jira, Notion, Todoist, Logseq, GitHub sub-issues) draws a task's family as a graph. Obsidian's graph becomes unreadable as it grows, needs a list alternative for screen readers, and can't be tested by role in jsdom. Small studies found indented trees read about as well as node-link diagrams, and better for labels. Sources: https://help.obsidian.md/plugins/graph, https://www.w3.org/WAI/ARIA/apg/patterns/treeview/, https://dl.acm.org/doi/fullHtml/10.1145/3441852.3471202, https://vis-uni-bamberg.github.io/hierarchy-vis
- **Siblings:** only Linear and Todoist show them, as a flat list of the parent's other subtasks, which matches this tree. Sources: https://linear.app/docs/parent-and-sub-issues.md, https://www.todoist.com/help/articles/use-the-task-view-to-manage-tasks-in-todoist-eDeRDO0C
- **Placement:** most tools put subtasks inline under the description. No tool surveyed has an always-open family pane, and no study compares placements. The owner kept the pane, so the main view stays a briefing.

## Review
- **Applied:** a collapse test, `TaskId` types, `Member` renamed to `FamilyTask`, test tidy-ups (domain status and priority types, no `as const`).
- **Left out:** a "Family" glossary entry, and sharing tree pieces with the project tree.
- **Known:** when the narrow-screen sheet opens, the parent row looks highlighted as well as the current task, probably from focus. Left as is.

## Deploy
The plan showed one update, the deploy succeeded, and assets were served correctly.
