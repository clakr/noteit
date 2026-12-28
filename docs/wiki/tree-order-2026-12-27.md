# Project tree order (2026-12-27)

[#123](https://github.com/clakr/noteit/issues/123), PR #134, merged as `clakr/noteit@dee8697`, deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`. Web only. The order itself landed early with #132, which needed it for the sidebar's Tasks group.

## Decided
- **Order:** every level of the project tree is sorted: top-level tasks within each section (and those without one), subtasks under their parent. Sections keep their order. Groups: in progress, ready, waiting on, blocked, completed; then priority, untriaged last; then outline position, which is creation order because the read returns tasks that way.
- **One function:** `byWhatCanMoveNow` and `outlineTree` in `packages/web/src/task-order.ts` order the tree, the sidebar's Tasks group and the task page's subtask list. The task page puts the context's subtasks into the outline's order with `inOutlineOrder`.
- **Markers:** a small muted icon after the title in project tree rows, the Connections pane's icons: a lock for blocked, an hourglass for waiting, labelled "Blocked" and "Waiting on". A task that's both shows only the lock. The sort and the markers share one rule, `blockedOrWaiting`. The sidebar has no markers.

## Judgement calls
- **Markers show the task's own state, not its group:** an in-progress task with an open blocker shows the lock while staying in the in-progress group.
- **Completed tasks show no marker**, even with a leftover wait or open blocker. The owner confirmed this.
- **Task page before the outline loads:** the subtask list shows creation order, then re-sorts. The owner declined a skeleton. Subtasks the outline doesn't list yet go last.

## Review
- **Applied:** one blocked/waiting rule for the sort and the markers; `topLevel` renamed `openTopLevel`; the task page's ordering moved into `task-order.ts`, with memoized sorts; a tsc-checked marker map; shared test helpers; the marker test checks every icon in a row.
- **No new read:** the task page's outline query hits the cache the sidebar fills.
