# Writing

Descriptions, notes, FYIs, outcomes and reference bodies are Markdown. People and other agents read them later, often without the context you have now. Write so a reader who wasn't there gets it on the first pass.

## Never put the date of the write in the text

noteit already records when every write happens: a note's `addedAt` and `editedAt`, a completion's `at`, and every write's time in the activity log. So never write the date you wrote or edited something into a title, description, note, FYI, outcome or reference: not in a heading, a label or a sentence. Don't write:

- `Evidence, 2026-12-20:`
- `## Reactive-step research (2026-12-20)`
- `## Decision (2026-12-20)`
- `## <person> told (2026-12-20)`

Write `## Decision` or `## <person> told` instead, and for an update, add a note. Dates about other things still belong: a deadline, a meeting day, or when a message was sent.

## Make it easy to read

- **Bottom line first.** Open with the outcome, decision or ask, then the detail.
- **Headings once there's more than one part.** A short note needs none; one with findings and a decision gets a heading for each.
- **One fact per list item.** Split a line that joins unrelated facts.
- **No private shorthand.** Spell out abbreviations, and name the task or person an id stands for: "blocked by *Pick colours* (`<task id>`)", not "blocked by `<task id>`".
- **Several short notes over one long one.** Write one note per subject, so a reader can skip what they don't need.

Not this:

```markdown
Evidence, 2026-12-20: chk'd w/ <person>, PR#2 ok, palette tbd, see <task id>, prices up 5%
```

But this, with the price rise in a note of its own:

```markdown
The homepage can ship; only the palette is still open.

## Checked with <person>

- The second pull request is approved.
- The palette isn't decided yet: see *Pick colours* (`<task id>`).
```
