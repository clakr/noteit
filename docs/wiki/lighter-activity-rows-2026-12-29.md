# Lighter activity rows and the Details pane (2026-12-29)

[#161](https://github.com/clakr/noteit/issues/161), PR #162, merged as `clakr/noteit@1b16e71`; the details card came in PR #163, merged as `clakr/noteit@24b2880`; client icons in PR #164, merged as `clakr/noteit@b0ba85e`; event and time on one line in PR #165, merged as `clakr/noteit@c83a26e`; the full-date tooltip in PR #166, merged as `clakr/noteit@b4077a3`; deployed to prod on 2026-12-29 from `clakr/noteit@fdd01a8`. Web only: each activity entry's details row is easier to scan, and Requested by moves from under the title to the side pane.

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

## Second revision: client icons and dates

After PR #163, the issue gained a "Client icons and dates" section.

- **Client icons:** a client only reports its registered name, so `actorOf` in `packages/web/src/activity.ts` matches it, ignoring case, against a typed table. Each match gives an icon and the client's proper name:

  | Registered name | Icon | Shown as |
  |---|---|---|
  | opencode | OpenCode logo | OpenCode |
  | claude code | Tabler's Claude icon | Claude Code |
  | copilot | Tabler's Copilot icon | Copilot |
  | noteit cli | Tabler's `terminal` | noteit CLI |
  | no client | Tabler's `user` | You |

  Any other agent gets Tabler's `robot`, with its registered name, or its client id when the name is empty.
- **OpenCode logo:** `packages/web/src/components/opencode-logo.tsx`, built from the official transparent light and dark SVGs (viewBox 0 0 240 300), at the brand's 16 × 20 px minimum. Its ink is `#1F1F1F` in the light theme and `#EEEEEE` in the dark one. The inner shade is the same ink at 20% and 28%. It keeps the brand's clear space of two strokes, 8px at 16px wide, from the name in the card, the only place it shows. It sits in the same icon map as the Tabler icons, and every icon takes the same label: hidden, or an image with a name.
- **At rest:** one small muted icon sits beside the time, before the source-kind icon: who, then where. It's Tabler's `robot` for every agent and `user` for you, the same size and colour as the kind icon. The first build showed each client's own icon here, but a prod preview showed the OpenCode logo at its brand minimum was too heavy in the row, so the logos and brand icons are now only in the card. The icon's accessible name is the actor's name (for example "OpenCode"), since the name isn't shown as text. The card, which describes the time, also gives the name.
- **Card:** the client icon sits beside the name. Each date leads with an icon instead of a word, with screen-reader text:

  | Date | Icon | Screen-reader text |
  |---|---|---|
  | the cited range, under the source | `messages` | "Messages" |
  | when the change was recorded | `clock` | "Recorded" |
  | when the note was edited | `pencil` | "Edited" |

  `cardTimeOf` and `cardRangeOf` drop the year when every date shown is in the current year, in the browser's time zone. They use short month, day, hour and minute, with `formatRange` for the range.
- **Judgement calls:**
  - The card keeps the tooltip's inverted colours, so the logo there uses the other theme's fills: `#EEEEEE` on the dark card in the light theme. Otherwise it would vanish. The card sets them through the `--opencode-ink` and `--opencode-shade` CSS variables.
  - "copilot" is matched as the registered name and shown as "Copilot".
  - noteit CLI uses `terminal` and the session source kind keeps `terminal-2`, so the two don't look the same.
  - The icon at rest is labelled with the actor's name for every actor.
  - The card's recorded time now uses the short format without the year, instead of the medium date and short time.
- **Tests:**
  - `packages/web/test/activity.test.ts`: `actorOf`, and both date functions with and without the year, in en-US and UTC.
  - `packages/web/test/app.test.tsx`: OpenCode, Claude Code, an unknown client and you: the robot or person at rest, and each one's own icon in the card; the icon-led dates with their screen-reader text; and no year for this year's dates.

## Third revision: event and time on one line

After PR #164, the issue gained an "Event and time on one line" section.

- **Title line:** each entry's first line has the event on the left and its time on the far right (`justify-between`), muted and smaller. An edited note adds "· edited <relative time>" after the time, such as "16 minutes ago · edited 5 minutes ago". The time is still the trigger for the details card. The title wraps when it's long, and the times don't shrink, so they stay together on the right. The reason stays on its own line below.
- **Removed:** the separate details row under entries and note cards, so nothing follows a note card. The at-rest robot or person and the source-kind icon are gone too. `EntryDetails` became `EntryTimes`, and its file `packages/web/src/components/entry-times.tsx`. With no labelled icons left, `mark-label.ts` is gone and every actor mark in the card is hidden from screen readers, next to the name in text.
- **Card:** unchanged, icons included.
- **Screen readers:** the item's name is still only its title. The timeline names an item by its title (`node_modules/@ui-sdk/react/docs/components/timeline.md`), which is why the time sits beside `TimelineTitle`, not inside it. The time's description is the card, so the actor and the source are still read. The existing description test covers this.
- **Layout:** the title and the times share one baseline-aligned row in the grid's second column. The line keeps the title's height, so it still lines up with the entry icon.
- **Tests** in `packages/web/test/app.test.tsx`:
  - the title line is the title and then the times;
  - the times read "time" or "time·edited …", with no icons and no actor or source;
  - the reason is right after the title line;
  - a note or FYI card is the last thing in its entry;
  - the card tests keep the card's icons, with the at-rest checks dropped.

## Fourth revision: full date on hover

After PR #165, the issue gained a "Full date on hover" section.

- **Tooltip:** the details card is gone. The entry's relative time is still a `toggleable` tooltip trigger, opening on hover, keyboard focus and tap, but the tooltip holds only the full date and time. An edited note's "edited <relative time>" has its own tooltip with its own full date. Both are in `packages/web/src/components/entry-times.tsx`.
- **Format:** `fullDateOf` in `packages/web/src/components/entry-time.tsx` uses `dateStyle: "full"` and `timeStyle: "short"` in the browser's language and time zone. In en-US that reads "Tuesday, December 29, 2026 at 7:50 AM": the locale's own joiner is "at", where the issue's example has a comma.
- **Not reused:** `ClockTime` formats only a short time, in a time zone it's given for the day page, so it doesn't fit.
- **Removed:**
  - the card, the actor marks and the source line;
  - `actorOf`, `ShownActor` and `ActorIcon`;
  - `opencode-logo.tsx`;
  - `cardTimeOf`, `cardRangeOf`, `cardDateFormat` and `DateZone`;
  - their tests.
  
  The actor, the source, the message range and the client icons are no longer shown on the task page.
- **Layout:** unchanged. The event is on the left, the time on the far right, and the reason below.
- **Tests** in `packages/web/test/app.test.tsx`:
  - hovering, tabbing to and clicking the time each show only the full date;
  - the edited time shows its own full date;
  - no actor, source or logo appears anywhere on the page, even with a tooltip open.
