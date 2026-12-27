# Sidebar switcher, calendar and days (2026-12-27)

[#116](https://github.com/clakr/noteit/issues/116), PR #131, merged as `clakr/noteit@37a8809`, not yet deployed. Web only. Follow-up decisions went into #120, #121 and a new issue, #132.

## Decided (#116)
- **Switcher:** the sidebar header's Home button became a project switcher, styled like the user menu. It names the open project (the task's project on a task page), or "All projects" elsewhere. Its menu lists "All projects", then every project, with a check and `aria-current="true"` on the open one. It has loading, error (with Retry) and empty states. In icon mode only its icon shows. The Projects list left the sidebar; the home page keeps it.
- **Calendar:** a "Calendar" item opens today's day page, with ui-sdk's month calendar (the `ui-sdk-mira` registry's `calendar`) below it. Today is marked. On a day page that day is selected and its month shown. The grid is hidden in icon mode.
- **Day page:** `/days/<YYYY-MM-DD>` shows the date written out, as a heading and a breadcrumb crumb, or "Not a valid day". What a day shows is #121.
- **Timezone:** days follow the browser's timezone. Days are validated with the domain's `CalendarDay`, and `localNow` moved to `packages/web/src/local-time.ts`, shared with follow-up dates.

## Judgement calls
- **Week start:** `index.html` has `lang="en"`, which would start every week on Sunday. The calendar gets `en-<browser's region>`, so names stay English and ui-sdk picks the start day from the region.
- **Owner-confirmed extras:** the day crumb, Calendar lit on any day page, and the switcher's states were kept.

## Review
- **Applied:**
  - The grid showed a stale month after browsing away. It's now keyed on the open day, plus a count of Calendar clicks, so clicking Calendar on today's page also returns to this month. A location key didn't work: the router keeps the same key when you click a link to the page you're on, and the key changed before the `date` param did.
  - `CalendarDay` replaced a `DayDate` brand, since the glossary's **Day** means a day's activity.
  - One `aria-current` on project and task pages, built with `useLinkProps` so the router's `"page"` doesn't override it.
  - The clock is pinned in the calendar tests.
- **Known:** picking a day with the keyboard redraws the grid, so focus leaves it (accepted for now). "Today" is read on render and doesn't roll over at midnight on its own.

## Marking days (#120, #121)
The owner asked for days with activity to be marked. That needs a month-wide read, so it was settled into the existing issues rather than #116:
- [#120](https://github.com/clakr/noteit/issues/120) gains a second read, `ActiveDays` (`month`, `timeZone`), which returns the days with at least one entry in `Day`. The glossary term is **Active day**.
- [#121](https://github.com/clakr/noteit/issues/121) marks active days with one dot under the date number, only in the shown month, and nothing in icon mode.

## Sidebar task tree (#132)
The owner asked for up to five top-level tasks in the sidebar, with subtasks like shadcn's sidebar-11 file tree. An uncommitted experiment in dev was approved and filed as [#132](https://github.com/clakr/noteit/issues/132):
- A "Tasks" group shows while a project is open.
- It lists the top five tasks that aren't completed, in #123's order, then "View all (N)".
- Rows are links, so a separate chevron toggles each branch, unlike sidebar-11, whose rows are only toggles. Icons line up with a blank space where the chevron would be.
- The experiment broke three page tests, which found titles that the sidebar now repeats. #132 limits those tests to the main area.

## Deploy
Not deployed yet. Prod still runs the #85 code.
