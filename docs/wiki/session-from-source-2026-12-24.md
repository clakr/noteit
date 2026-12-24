# Session filled from the cited source (2026-12-24)

On 2026-12-24, [#91](https://github.com/clakr/noteit/issues/91) shipped in PR #99, merged as `clakr/noteit@f375408` and deployed to prod the same day. This page records what the owner settled and what came up along the way.

## Decided with the owner
- **Where:** the fill is in the domain, where a write's provenance is built, so one rule covers MCP, HTTP and the CLI. It applies to rejected writes too.
- **Order:**
  1. A `session` the write sends wins whole.
  2. Otherwise, the harness header's session: the CLI's OpenCode session.
  3. Otherwise, when the write cites a `session` or `agent` source, that source's `harness` and `sessionId`.

  The CLI's session comes before the source so that a subagent citing its parent's source is still recorded as itself.
- **Never filled:** `parentSessionId` is never filled. Other source kinds, such as `whatsapp`, fill nothing.
- **Description:** the `session` input description is "Who makes this write. Filled from a cited session or agent source; yours replaces it whole." It replaces the pointer to the guide that #90 had left.

## Along the way
- **Shared test citation:** it cited a `session` source, so the new rule broke 131 domain stories. The owner chose to point it at a `relayed` source, which fills nothing, rather than add the session to every expectation. Stories that aren't about sessions keep their meaning.
- **CLI contract test:** its hand-written `GetSource` and `GetProjectReads` replies now include the filled session, because those writes cite a `session` source.
- **Review fixes:**
  - `docs/design.md` and `GLOSSARY.md` still said only the CLI fills `session`, and both were updated.
  - A test was added for a rejected write citing an `agent` source.
  - `withHarnessSession` became `withSession`.
  - `sessionOf(kind)` was added next to `hasReads` in `source-kind.ts`.
  - The check that the cited source is the one in context is now shared with `checkCitation`.
- **Guide:** the "Say why" paragraph states the order. The index is 11,990 of its 12,000 characters.

## Deploy
`pnpm run plan` showed one update to the Worker and no replacements, and the deploy succeeded. After ~45 s, all 39 assets were served with the right type. Over the CLI, prod's guide shows the new "Say why" text. Nothing was written to prod.
