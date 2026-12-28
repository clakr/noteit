# Guide: the writing topic (2026-12-28)

[#128](https://github.com/clakr/noteit/issues/128), PR #142, merged as `clakr/noteit@c54398c`, deployed to prod on 2026-12-28 from `clakr/noteit@c54398c`. Domain only: the guide and call descriptions.

## Built
- **`writing` topic:** a new guide page, `packages/domain/src/guide/pages/writing.md`, on readable Markdown in descriptions, notes, FYIs, outcomes and reference bodies, for people and agents alike. It opens with the date rule, then five rules: bottom line first, headings once there's more than one part, one fact per list item, no private shorthand (spell out abbreviations, name the task or person an id stands for), and several short notes over one long one. It ends with a short bad and good note.
- **The date rule in one place:** the `writing` page says never to put the date of the write into a title, description, note, FYI, outcome or reference, not in a heading, a label or a sentence, so it covers task titles, which aren't Markdown, with `Evidence, 2026-12-20:`, `## Reactive-step research (2026-12-20)`, `## Decision (2026-12-20)` and `## <person> told (2026-12-20)` as what not to write. Dates about other things still belong. The `notes` page keeps that notes carry `addedAt` and `editedAt`, and the `tasks` page keeps what the activity log and `completion.at` record; both point to topic `writing` for the rule.
- **Index:** maps `writing` to "before your first write that carries Markdown", with no calls, like `rejections`.
- **Call descriptions:** `toolDescription` (`packages/domain/src/tool-description.ts`) takes `{ takesMarkdown: true }`, which adds "Read topic `writing` for readable Markdown." before the example input. The nine writes that take Markdown pass it: `CreateTask`, `EditTask`, `ReplaceInDescription`, `CompleteTask`, `AddNote`, `AddFyi`, `EditNote`, `ReplaceInNote` and `AddReference`. The backticks reach MCP tool descriptions and CLI help as plain text.

## Index trims
The index was at 9,993 of its 10,000 characters, and is at 9,993 again with the `writing` line. To make room, without dropping a fact:
- the Topics section no longer repeats how MCP tools are named (`AgentApi_<Call>_send` and `_ask`), which "Arguments nest under `input`" already says;
- the opening says "as `Guide` answers it" instead of "as the `Guide` call answers it".

## Judgement calls
- **The test covers writes only:** it finds the commands whose description or field descriptions mention Markdown. `Guide` mentions Markdown because it answers in Markdown, but takes none.
- **The `tasks` page lost the rule too,** not just `notes`: it had the same rule (#122), and the rule now lives in one place. A test checks that no page but `writing`, nor the index, states it.
- **Existing writes aren't edited,** as decided.

## Tests
- `packages/domain/test/guide.story.test.ts`:
  - every write whose description or field descriptions mention Markdown says "Read topic `writing`" (it failed first for all nine calls, and fails for a call that leaves out `takesMarkdown`);
  - "points only to topics there are" also reads call descriptions;
  - the `writing` page states the date rule with the four examples, for titles too, and no other page or the index does;
  - the `notes` page keeps `addedAt` and `editedAt`, and both it and the `tasks` page point to topic `writing`.
- The existing guide tests cover the new topic's page, its index line and the size limits.

## Follow-ups
- None.
