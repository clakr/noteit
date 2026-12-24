# Task reads, start on read, and a shorter guide (2026-12-24)

On 2026-12-24, four merged PRs were deployed to prod together:

- [#87](https://github.com/clakr/noteit/issues/87): PR #94, merged as `clakr/noteit@1994cc7`
- [#88](https://github.com/clakr/noteit/issues/88): PR #95, merged as `clakr/noteit@e4d2bf4`
- [#92](https://github.com/clakr/noteit/issues/92): PR #96, merged as `clakr/noteit@4c6800c`
- [#90](https://github.com/clakr/noteit/issues/90): PR #97, merged as `clakr/noteit@578021c`

This page records what the owner settled for each and what came up along the way.

## Reads for a task (#87)
- `LogRead` takes an optional `forTaskId`. Any task in the project counts.
- Task reads appear in `GetProjectReads`, and the project's cursor skips them.
- `TaskContext.reads` is a list of `{ sourceId, from, to, at }`. Sources not linked to the project are left out.

## Start on read (#88)
- There's no park status.
- A read logged for an open task starts that task and its ancestors, and reopens any completed ancestors. These are ordinary `TaskStarted`/`TaskReopened` events carrying the read's provenance, built with the helpers from #89.
- A task that is in progress or completed only gets the read logged.
- A blocked task gets the read logged, and nothing starts. The starts happen all or nothing.
- `StopTask` requires a free-text `reason`.
- The citation is still checked first.

## Guide index and topics (#92)
- `Guide` takes an optional `topic`. Its values are `people`, `sources`, `relations`, `notes`, `catch-up`, `activity` and `rejections`. An unknown topic fails input decoding, and the error lists the valid topics over MCP, HTTP and the CLI.
- With no topic, `Guide` returns the index. A test caps the index at 12,000 characters. It lists every call in one line, under Commands and Queries, and every topic with a "read when…" line.
- The old 42K document's Calls table is gone. Details it held that weren't in the tool descriptions moved into those descriptions.
- The review found three sentences lost in the move, and they were restored before merge. Grouping calls under Commands and Queries came from the review too, replacing the old Kind column, with a test.

## Shorter signatures (#90)
- **Owner decisions at triage:**
  - Every input field description over MCP is at most 100 characters, and a test enforces this.
  - The index states once which fields calls share. Each call line lists its other required fields, and a test derives them from the schemas.
  - Wrong guesses get pointers: `RenameTask` and `UpdateTask` → `EditTask`, `GetTask` → `TaskContext`, `ListTasks` → `ProjectOutline`.
  - No alias tools.
- **Hidden descriptions:**
  - Over MCP, `source` and its `from`/`to` had no description, so agents never learned the whatsapp range.
  - A description added after a schema check lands on the check, and the JSON Schema leaves it out (`effect/src/SchemaAST.ts`). A description on a `DateTimeUtc`'s type side is lost too, because the JSON Schema reads the encoded side (`effect/src/internal/schema/toRepresentation.ts`).
  - The same bug turned up after the review: it hid `revisitOn`, `followUpOn`, RevisitsDue's `on`, the source kinds' `date`, and LogRead's `from`/`to`. All were fixed with `annotateKey` or by annotating before the check. A test checks each one.
- **Review fixes:**
  - Two lost facts came back: what each follow-up kind means, and `outcome`'s late-note hint.
  - The index says `source` is optional on the six source calls, and a test checks this against the schemas.
  - The "Optional." prefix is banned in field descriptions by a test, since the schema's `required` list already says it.
- **Size, measured over MCP:**

  | | Before | After |
  |---|---|---|
  | Field descriptions | 17.5K | 14.5K |
  | Whole input schemas | 80.6K | 80.9K |
  | Output schemas | 63.9K | 65.9K |

  Restoring the hidden descriptions, and `annotateKey`'s `allOf` wrapping, added back more than the trimming saved. The restored descriptions also show in replies that share those types.
- **Agreed follow-ups:**
  - Describe those fields on the input fields only, so replies stop carrying advice meant for calls.
  - Shrink the `session` description in #91, which rewrites it anyway.

## Input-only descriptions (follow-up to #90)
PR #98, merged as `clakr/noteit@4df9642`, was deployed later the same day.
- **What moved:** the descriptions restored in #90 now sit on the input fields, and the shared types carry none:
  - `annotateKey` at the input site stores the description on a copy of the field's schema (`effect/src/SchemaAST.ts`).
  - Source kinds use a separate `SourceKindInput` for `CreateSource` and `ChangeSourceKind`.
- **`session`:** its description showed in replies even before #90, and now sits on the input field only. The owner accepted this.
- **Guard:** a test fails if any output schema description over MCP contains "read topic" or "read the guide", or equals a description meant only for inputs.
- **Size:** measured on prod's live `tools/list` after the deploy, output schemas came to 62,520 characters, down from 65.9K and below the 63.9K from before #90. Input schemas were 80,938, unchanged by #98, and no output schema carried call advice.
- **Deploy:** the plan showed one update and no replacements, and all 39 assets were served with the right type.
- **Stale catalog:** the Code Mode tool catalog in the chief of staff's session lagged behind the deploy, so the check went to prod's MCP endpoint directly, using the CLI's sign-in.

## Review
For #92, the chief of staff first ran the review by hand instead of loading the `code-review` skill. The owner pointed this out. From #92 on, the skill is loaded for every review.

## Deploy
`pnpm run plan` showed one update to the Worker and no replacements, and the deploy succeeded. After ~45 s, all 39 assets were served with the right type. Over the CLI against prod, `api guide --topic relations` returned the page, and `--topic nope` failed with the list of topics. The Code Mode MCP client in the chief of staff's session still had the old `Guide` schema cached, which dropped `topic`, so it returned the index instead. Nothing was written to prod.
