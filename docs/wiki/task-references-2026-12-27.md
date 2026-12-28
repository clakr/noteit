# A task's references in the web app (2026-12-27)

[#119](https://github.com/clakr/noteit/issues/119), PR #139, merged as `clakr/noteit@7d93577`, deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`. Web and server. Folds in #136.

## Built
- **References section:** the task page shows a read-only "References · N" section below Notes and above Activity, N counting the references shown. It's hidden when there are none to show.
- **Cards:** each reference is a card like a note: a bookmark icon (the one Activity uses for reference events) and its title. The title links to the reference's URL in a new tab, with an external-link icon, when it has one. Below it go the body as Markdown and the files as image previews and file links.
- **Badges:** a reference added after completion gets the "after completion" badge, like notes.
- **Removed references:** hidden by default. "Show removed references" in View options shows them muted, with a "removed" badge, and remembers it in the URL as `removed=show`, independent of `outdated=show`. View options appears when there are out-of-date notes or removed references.
- **Reference files:** `GET /attachments/<space id>/<project id>/<task id>/<attachment id>` also serves a reference's files, under the same rules as a note's: the task's own project only, and nothing for a deleted file. A removed reference's files are already marked deleted, so they get 404 ([ADR 0006](../adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md)).

## Judgement calls
- **View options lists only what applies:** "Show out-of-date notes" appears only when there are out-of-date notes, and "Show removed references" only when there are removed references.
- **Removed references keep their link:** a shown removed reference is muted but keeps its title link, and shows no files, since they're deleted.
- **No times on reference cards:** unlike notes, a reference card shows no added time, because the Reference record has none.
- **One attachments component:** `NoteAttachments` became `Attachments` (`packages/web/src/components/attachments.tsx`), shared by notes and references.

## Follow-ups
- None. A project-wide list of references stays out of scope: no read provides one.
