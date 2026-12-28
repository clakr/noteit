# Conventions topic (2026-12-28)

[#148](https://github.com/clakr/noteit/issues/148), PR #154, merged as `clakr/noteit@6f2bc31`, deployed 2026-12-28 from `clakr/noteit@abfc4ab`. Guide only: a new topic page, its index line and a test.

## Built
- **Topic `conventions`:** an app-wide, static page, the same in every space. The index maps it to "before your first write", with no calls, like `writing`. "Start here" has no new step.
- **The five conventions**, each pointing to the topic for its calls:
  - Lead with the tasks when proposing changes.
  - Mark a question still to ask a person with `AddToAsk` (topic `people`).
  - File uncertain work anyway, and complete it as `notPlanned` if it doesn't happen (topic `tasks`).
  - After completing a subtask, check the parent: `CompleteTask` answers `parentReady` (topic `tasks`).
  - Always give an `outcome` when completing (topic `tasks`).
- Conventions editable per space are a possible later feature.

## Judgement calls
- **Index trims:** the index was at 9,983 of its 10,000 characters. To fit the new line without dropping a fact:
  - "The CLI prints the reply as JSON on stdout. A rejection is printed as JSON on stderr, and the command exits with code 1." became "The CLI prints the reply as JSON on stdout, and a rejection as JSON on stderr, exiting with code 1."
  - "the six source calls named under "Topics"" became "the six source calls under "Topics"".
  - The index is now at 9,998.
- **No pointer on the first convention:** proposing changes uses no call.
- **Design and glossary unchanged:** the design's Guide paragraph names topics only as examples, and the glossary has no topic entry.

## Tests
- `packages/domain/test/guide.story.test.ts`: `Guide` with topic `conventions` names `AddToAsk`, `notPlanned`, `parentReady` and `outcome`, and points to topics `people` and `tasks`. The existing index-map, size and topic-pointer tests cover the rest.
- A local CLI run read the page, the index line, and the topic in the unknown-topic rejection.
