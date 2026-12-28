# Markdown fields and task connections (2026-12-27)

Three web changes merged on 2026-12-27, deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`:
- The Family pane widened to 20rem (`w-80`), PR #127, merged as `clakr/noteit@fd6e8ee`.
- [#114](https://github.com/clakr/noteit/issues/114), PR #129, merged as `clakr/noteit@8bacb34`.
- [#115](https://github.com/clakr/noteit/issues/115), PR #130, merged as `clakr/noteit@9ecae2a`. It replaces #64's Family pane: see [Task family side pane](task-family-2026-12-27.md).

All web only, with no domain changes.

## Markdown fields (#114)

### Decided
- **Renderer:** Sätteri 0.12.0, with `@bruits/satteri-wasm32-wasip1` 0.12.0 for the browser (a ~3.2 MB `.wasm` asset). It renders the description, every note (FYIs included) and the completion outcome as GitHub-flavoured Markdown. The title stays plain.
- **Off:** footnotes (they reused ids across blocks) and frontmatter. Raw HTML shows as text. Code blocks have no highlighting.
- **URLs:** only http, https, mailto and relative URLs survive, for links and images. Any other link is replaced by its text, and a disallowed image by its alt text. Links open in a new tab with `noopener noreferrer`. Remote images are kept. Task-list checkboxes are read-only.
- **Style:** `@tailwindcss/typography` 0.5.20, `prose prose-sm max-w-none prose-theme`, with the prose colours mapped to the theme tokens, so dark mode needs no invert rules. Inline code has a muted background and no backticks. Markdown h1–h3 are capped at body size, semibold.
- **Outcome:** a new Outcome section, shown only when the task has one.
- **Activity:** text changes in the Activity section stay plain.
- **Page labels:** the owner found Markdown headings hard to tell from the page's section headings. A lean survey (Linear, GitHub, Jira, Notion, Plane, Asana) found two routes: no "Description" label (Linear, Notion, Plane) or the description in a box (GitHub). The owner saw mock-ups of both and picked: "Description" label kept for screen readers only (`sr-only`); Notes, Outcome and Activity labels small and muted; "Notes · N" counting current notes. "Show more" for long descriptions: not now.

### Review
- **Applied:** footnotes off; an allowlist instead of a `javascript:` blocklist, with a scheme check that avoids `URL.parse`; the invert lines removed; inline code and heading sizes.
- **Known:** with footnotes off, `[^1]: b` reads as a link definition, so `[^1]` becomes a relative link. Left as is.

## Connections (#115)

### Decided
- **Where:** the right-hand pane (now 28rem, `w-[28rem]`, on `lg` and up) and the narrow-screen sheet and its header button are named "Connections". They show when the task has family or any relation. Nothing about relations stays in the main view. The first build put a Relations section in the main view; the owner moved it to the pane.
- **Groups**, in order, each with a muted label and an icon: Parent, Siblings, Subtasks, Blocking, Follow-ups, Relates to, Waiting on. Empty groups are hidden. The relation icons are the ones the Activity timeline uses, from one map (`connectionIcons`), a `Record` so `tsc` fails if a group has no icon.
- **Lists:** Parent (the ancestor chain, top-level first), Siblings and Subtasks are flat lists. A subtask with its own subtasks shows "+N".
- **Diagrams:** Blocking, Follow-ups, Relates to and Waiting on are small node diagrams. The owner sketched Blocking (blockers above, the task, blocked tasks below) and asked for the others to follow. Nodes wrap to two lines, with the full title in a tooltip. The current task's node is highlighted and not a link. Line styles:
  - Blocking: solid arrows, dashed and muted once the blocker is completed.
  - Follow-ups: curves with the kind (split, side effect, replaces, in lowercase) on them.
  - Relates to: dashed, with no arrow; a task in another project shows that project's name.
  - Waiting on: dotted arrows, each ending at its own point. A person is an initials badge with their name; text has an hourglass. A calendar button shows the follow-up date ("Dec 20", with the year only when it isn't this year) in a tooltip, and it and its line turn red once the date is before today in the browser's local calendar. No "overdue" wording.
- **Header:** a red "Blocked" badge while the task is blocked, and a muted "Requested by …" line under the title once `ListPeople` has loaded.
- **People:** names come from `ListPeople`, newly added to the web's reads. An id not in the list shows "Unknown person". While the list loads, Waiting on keeps the person with a placeholder name.

### Graph over tree, reversed
#64 chose a tree over a graph, citing screen readers and role-testing in jsdom. #115 draws diagrams for relations and lists the family flat. The owner judged the diagrams on screen at each step and chose them. The two concerns are handled this way:
- Each link's accessible name carries the relation, status and kind (e.g. "Blocked by: …, completed"), and each diagram is a named group, so the drawing itself is `aria-hidden`.
- Tests find nodes by role and name. jsdom has no `ResizeObserver`, so `packages/web/test/setup.ts` stubs it.

### How it's built
- `packages/web/src/components/connection-diagram.tsx` draws the lines in an SVG behind the nodes. It measures each node as it registers, with a `ResizeObserver`, and redraws only when a box moved. A node outside a `Diagram` throws.
- `packages/web/src/components/task-connections.tsx` holds the groups and `hasConnections`. `task-family.tsx` and its ui-sdk tree are gone.
- `packages/web/src/follow-up-date.ts` compares and formats follow-up dates with `effect/DateTime`.

### Review
- **Applied:** `effect/DateTime` for dates; `Match` for waiting-on targets; nothing about people shown before they load; `LinkedTask` renamed (the glossary avoids "linked task"); nodes re-observed on remount; domain types instead of `as const` in tests.
- **Left out:** sharing the Blocking and Follow-ups diagram structure, building every edge through a helper, and a stronger highlight for the current node.
- **Glossary:** "Connections" added.

## Deploy
Deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`.
