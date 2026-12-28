# Notes in the activity timeline (2026-12-28)

[#156](https://github.com/clakr/noteit/issues/156), PR #160, merged as `clakr/noteit@bb598a6`, deployed to prod on 2026-12-28 from `clakr/noteit@fe78e54`. Web only: notes move from their own section into Activity, which shows the newest entries first, a page at a time.

## Research
- Issue trackers show comments and events in one feed, newest or oldest first, rather than in two lists.
- GitHub collapses hidden comments to one line with "Show comment"; replaced notes follow that pattern.
- Guidance on "load more" buttons says to move focus to the first new item and to announce how many were added.

## Built
- **Cards:** each note shows as a card at its "Note added" or "FYI added" entry, under the entry's title: its current body, its attachments, and its FYI and "after completion" badges. Below the card is the entry's usual row (who · reason · source · time), plus "· edited <time>" when the body was edited. An entry whose note isn't in the task's notes stays a plain line. The Notes section, its count and "No notes yet." are gone.
- **Replaced notes** stay at their own entry, collapsed to a muted "Replaced note" line (the glossary's term) with Show and Hide. The view option that showed replaced notes, its `outdated=show` URL parameter and the nested "Earlier versions" are gone. Old links that carry the parameter still load; the page ignores it, but it stays in the address bar.
- **"Note replaced"** reads `Note replaced: “<excerpt>” → “<excerpt>”` (the owner's pick from three wordings). Each excerpt is the first line of that note's body as plain text, from `markdownToMdast` in `packages/web/src/markdown.ts`, cut to 40 characters with "…". It links to the note's card. A note without a card on the page, or whose first line has no text (such as an image without alt text), reads "a note", without a link.
- **Jumping to a card:** a link shows enough entries to reach the card and expands it if it's a replaced note. It then scrolls the entry to the centre (smoothly unless the system asks for reduced motion), focuses it and rings the card for 2 seconds. The ring fades except with reduced motion.
- **Paging:** the 5 latest entries show first, and a note card counts as one entry. "Show 10 more" and "Show all (N)" come next; both disappear once everything is shown. Focus moves to the first newly shown entry through the timeline's controller (`@ui-sdk/react` docs, `docs/components/timeline.md`, "Status"), and a polite status region says how many entries were added. Nothing is kept in the URL. Paging slices the log the web already loads, so the API is unchanged.
- **"Show changes"** on "Note edited" shows the new and previous body as plain text. Description edits use the same `BodyChange`.
- References keep their own section, now between the description and Activity.

## Judgement calls
- Cards keep their "Note added" / "FYI added" title line, and the card sits between it and the details row (accepted by the owner).
- Jumping focuses the card's timeline entry, which holds the card and is the timeline's focus stop.
- Each task's activity starts again at 5 entries: the timeline is keyed by task.

## Tests
- `packages/web/test/activity.test.ts`: cards matched by note id, plain lines for unknown notes, the new and previous text of edits, the replacement's excerpts and links, and how many entries to show to reach a card.
- `packages/web/test/app.test.tsx`: cards with their badges, attachments and details; replaced notes with Show and Hide, with no view option; paging with focus, the announcement and an unchanged URL; jumps with and without reduced motion, and the highlight clearing after 2 seconds; and "Show changes" on description and note edits. The fake activity log now lists a "Note added" or "FYI added" entry for each of the context's notes, as the real log does.
