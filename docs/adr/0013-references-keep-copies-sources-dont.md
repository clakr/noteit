# References keep copies of what they point to; sources don't

A task's work often draws on material outside noteit, such as a brand's website or a file it sent, and later someone asks where a piece of data came from. So a task can hold **references**: a title plus any of a link, files and a Markdown body, and the body may copy the material's exact words. This looks like it contradicts [ADR 0008](0008-typed-sources-with-reads-and-cursors.md), where nothing from a source is quoted. It doesn't. Sources are private chats and meetings, and copying them into noteit is the risk that rule guards against. Reference material is public or was handed to us to work from, and websites change, so a copy is the only lasting record of what was used.

## Considered Options

- **A note with a link or attachment**: no new record, but references can't be listed or queried apart from the rest of the notes, and keeping them depends on convention.
- **New source kinds for websites and files**: reuses citations, but a source says where a write came from, not what the work drew on. One write would need to cite both.
- **Link only, no copies**: matches ADR 0008, but loses what the page said once it changes.
