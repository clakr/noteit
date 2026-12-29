# Lighter activity rows and the Details pane (2026-12-29)

[#161](https://github.com/clakr/noteit/issues/161), PR #162, merged as `clakr/noteit@1b16e71`. Web only: each activity entry's details row is easier to scan, and Requested by moves from under the title to the side pane.

## Research
- Jira, Shortcut and Plane keep the requester in a details panel on the right.
- Notion names who edited something only when it's selected.
- Toggletips are the accessible way to reveal something when it's asked for: a real button that opens on click, tap or keyboard.
- Intercom marks each message with a small icon for where it came from.

## Built
- **Details pane:** the side pane "Connections" is now "Details", as are the narrow-screen sheet and its header button. Requested by comes first, as a "Requested by" label with a chip per person, then the connections as before. The pane and the sheet button appear when a task has Requested by or connections. Requested by is no longer under the title.
- **Actor:** an icon button, a robot for an agent client and a person for you, labelled with the actor's name. Clicking or tapping it opens a toggletip with the name, built on shadcn's Popover (`packages/web/src/components/ui/popover.tsx`, from `shadcn add popover`, on `@ui-sdk/react/popover`). Escape closes it.
- **Reason:** its own line under the entry title, in full, in regular-size muted text. It's the entry's `TimelineDescription`, so screen readers hear it with the entry.
- **Source:** `SourceChip` (`packages/web/src/components/source-chip.tsx`) shows a cited source as a small muted chip with its source kind's icon, the kind as screen-reader text, and the source name. When the citation names a message range, the chip adds it, formatted by `citedRangeOf` in `packages/web/src/activity.ts` with `Intl.DateTimeFormat.formatRange`, in the browser's locale and time zone. A range always has both ends: the domain rejects a citation with only one ("Send both from and to, or neither", `packages/domain/src/source/citation.ts`). Free text from before sources stays plain muted text with no icon. `SourceChip` takes the entry's source and switches once on the citation's `_tag`.
- **One row everywhere:** entries and note cards share `EntryDetails`: actor, source and time, plus "edited <time>" under a note card whose body was edited.

## Judgement calls
- **Kind icons** (tabler): `whatsapp` brand-whatsapp, `meeting` users-group, `session` terminal-2, `agent` sparkles (so it isn't confused with the agent actor's robot), `relayed` arrow-forward-up.
- **The range follows the locale.** The issue's example, "Dec 20, 11:30–11:36", is illustrative. In en-US it reads "Dec 20, 11:30 – 11:36 AM", with ICU's thin spaces around the dash.
- **A missing source** (a cited source not in this space, which only rejected writes can have) shows no chip.
- **The sheet button** uses tabler's `layout-sidebar-right` icon instead of `sitemap`, since it now opens Details.
- **While people load,** the Requested by chips wait, as the line under the title did.

## Tests
- `packages/web/test/activity.test.ts`: `citedRangeOf` with a range and without one, in en-US and UTC.
- `packages/web/test/app.test.tsx`:
  - Requested by in the Details pane and sheet;
  - the actor icon and its toggletip, opened by click, Enter and Space;
  - the reason line;
  - the source chip under entries and note cards, and free text kept plain.

  The Connections pane and sheet tests now look for "Details".
