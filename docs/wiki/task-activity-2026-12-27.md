# Task activity on the task page (2026-12-27)

[#85](https://github.com/clakr/noteit/issues/85) shipped as PR #126, merged as `clakr/noteit@d4c7197`. Web only, with no domain changes and no new reads beyond `TaskActivityLog`.

## Decided
- **Section:** "Activity", below Notes in the main view. The glossary lists "timeline" under Avoid, so the UI and the app's own names say "Activity"; only the vendor component and its wrapper are called Timeline.
- **Component:** ui-sdk's Timeline (`@ui-sdk/react/timeline`). The `ui-sdk-mira` registry has no timeline item, so `packages/web/src/components/ui/timeline.tsx` is written by hand.
- **Entries:** newest first, with Created last. Each is one line of text, then a muted line with the actor ("You" or the agent client's name), the reason and source name when present, and a relative time (exact time in a tooltip). Rejected writes are left out.
- **Old → new:** the log stores each event's new value only, so the web replays the applied events oldest-first to get the previous title, priority, parent, revisit date and requested-by count. Description edits keep both texts behind a "Show changes" toggle.
- **Names it can't show:** a related task shows its title when `TaskContext` has it, otherwise "a task", still linked to `/tasks/<id>`. People always read "a person" or "N people": no read the web uses returns a person's name. A move within the same parent reads "Moved to another section", since section names aren't loaded. A reopen caused by a subtask reads as a plain "Reopened".
- **Markers:** one Tabler icon per event kind, so the kind reads before the text. Status events reuse the task status icons (`statusIcons` in `task-state.tsx`). Removals and clears use their add's icon, muted. Monochrome otherwise.

## How it's built
- `packages/web/src/activity.ts` decodes each `outcome.event` against the domain's event schemas (`LoggedEvent`, without actor, reason, source and session), then replays them with `Array.mapAccum`.
- `queries.ts` loads every page with `Stream.paginate`. `NoteitReads.TaskActivityLog` is `WithoutPageStreams<…>`, because a paged query's client type also carries `pages` and `entries` streams the test fake can't supply.
- **Enforced rules:**
  - `test/activity.test.ts` fails when a Project event that lands in a task's log (one with a `taskId`, the view's own rule) is missing from `LoggedEvent`.
  - `markerIcons` is a `Record` keyed by every `LoggedEvent` tag, so `tsc` fails if an event has no icon.
- **Router fact:** a link with no slug must pass `slug: undefined` explicitly; otherwise TanStack Router keeps the current page's slug (`taskIdLink` in `links.ts`).

## Review
- **Applied:** the event coverage test; `Stream.paginate` and `Array` helpers; entry helpers moved into `activity.ts`; renames.
- **Left out:** merging the replay and text switches into one map; showing the subtask behind a reopen.

## Deploy
The branch was deployed to prod before merging so the owner could see real data: the plan showed one update, and the assets were served correctly. After the merge the plan showed no changes. The owner has feedback to give after the Days work.
