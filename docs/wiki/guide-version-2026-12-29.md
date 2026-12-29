# Guide version and the changes topic (2026-12-29)

[#171](https://github.com/clakr/noteit/issues/171), PR #175, merged as `clakr/noteit@a187372`, deployed to prod on 2026-12-29 from `clakr/noteit@370a431`. Agents can now tell that the guide changed since they read it, and what to do differently.

## Built
- **`guideVersion`:** the first 8 characters of a SHA-256 hash over every guide page except `changes`. `pnpm run guide:build` writes it to `guide-pages.generated.ts` and prints it. A deploy that doesn't change the guide keeps it.
- **In every MCP reply:** it comes first in reads, writes, typed rejections and `Guide`, and each tool's output schema declares it. The server instructions name it too.
- **Topic `changes`:** newest entry first, each headed by its version and date. The first entry also sums up 2026-12-28.
- **Four conventions:** subtask titles, deadlocks, who decided, and references.
- **Glossary:** Guide version.

## Changing the guide
1. Edit the pages, then run `pnpm run guide:build`.
2. Add an entry at the top of `changes.md` with the version it prints.
3. Run `pnpm run guide:build` again. A test fails until the newest entry has the current version.

## How it works
- `packages/server/src/guide-version.ts` wraps Effect's `McpServer` service and overrides `addTool`, which toolkit registration calls. `AgentMcp` is built on the wrapped service, so both MCP protocols get the field from one place and no call's own schema changes.
- A tool without an object output schema fails at startup instead of going without a version.
- **Without a version:** malformed arguments (protocol errors), unexpected server errors (plain text) and the CLI.

## Judgement calls
- **Deadlocks:** the convention says "through `blocks`", because "waiting on" means a person or an outside event in the glossary. It covers every task above the subtask, since a parent can't complete while a subtask at any depth is open.
- **Index trims:** 21 wording trims made room for the rule. The index and `sources` pages now say "user", not "owner", as the glossary asks.
- The rule is written in both the index and the server instructions, because an agent may see only one of them.
