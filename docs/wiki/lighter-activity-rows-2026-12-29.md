# Lighter activity rows and the Details pane (2026-12-29)

[#161](https://github.com/clakr/noteit/issues/161), PR #162, merged as `clakr/noteit@1b16e71`; the details card came in PR #163, merged as `clakr/noteit@24b2880`. Web only: each activity entry's details row is easier to scan, and Requested by moves from under the title to the side pane.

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

## Revision: the details card

The owner found PR #162's actor icon and source chip still too much, so the issue was reopened with a revised details row.

- **Research added:** GitHub and Jira show a relative time with the exact date on hover, and keep the origin out of the row. A plain hover tooltip fails touch and keyboard users.
- **At rest:** the entry's icon and title, the reason line, the relative time, and one tiny muted icon of the source kind beside the time. Free text and no source get no icon. A note's "edited" marker stays beside the time.
- **Details card:** the relative time is a button that opens a card with the actor's name, the source (kind icon, name and range) and the exact date and time, plus the exact edited time for an edited note. Free text shows plainly in the card. The actor icon, its toggletip, the visible source chip, `source-chip.tsx` and `ui/popover.tsx` are gone. `EntryDetails` moved to `packages/web/src/components/entry-details.tsx`.
- **Why a tooltip:** no library component opens on hover, focus and tap without a workaround except Tooltip with `toggleable`:
  - The hover card opens on hover and focus, but a tap follows its link (`node_modules/@ui-sdk/react/docs/components/hover-card.md`, "Touch screens have no hover").
  - The popover with `openOnHover` opens on hover and press, but not on focus (`popover.md`, "Open on Hover").
  - A `toggleable` tooltip opens on hover, keyboard focus and press, and its content is in the page from the start, describing the trigger (`tooltip.md`, "Touch", and its accessibility notes). So screen readers get the actor, the source and the exact time even while it's closed. The owner picked it.
- **Judgement calls:**
  - The card keeps the tooltip's dark colours and is styled as a card only by its stacked lines and padding, since the shared `ui/tooltip.tsx` draws its arrow in the tooltip colour.
  - The "edited" marker is plain relative text; its exact time is in the card.
  - Focus opens the card only when it comes from the keyboard (`@ui-sdk/core/dist/foundation/popups/popup-features.js`, `isFocusFromKeyboard`).
- **Tests** in `packages/web/test/app.test.tsx`:
  - the row at rest;
  - the card opened by hover, by tabbing to the time and by click;
  - the agent's name and free text in the card;
  - the time's screen-reader description.

  The toggletip and chip tests are gone.
