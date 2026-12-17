# MCP protocol check (2026-12-17)

On 2026-12-17 a subagent built the walking skeleton for [#2](https://github.com/clakr/noteit/issues/2) on branch `issue-2-walking-skeleton` and deployed it to the owner's Cloudflare account on `workers.dev`. It checked which MCP protocol version each harness sends to `DomainAi.toMcp`. This is the protocol risk from the [MCP spike](spike-mcp-2026-12-17.md). The deployed URL is left out of this public repo: it has the form `https://noteit-noteitworker-prod-<suffix>.<account>.workers.dev/mcp`.

## What was deployed
- The Worker serves one tool, `AgentApi_CreateProject_send`, through `DomainAi.toMcp` on `McpServer.layerHttpRequestScoped` with only `McpProtocol.v2026_07_28`. There is no auth yet. OAuth comes with [#3](https://github.com/clakr/noteit/issues/3).
- Every request to `/mcp` is logged (`packages/server/src/McpRequestLog.ts`): the `MCP-Protocol-Version` header, the JSON-RPC method, the `initialize` request's `protocolVersion`, the client's name and version (from `initialize`'s `clientInfo`, or from 2026-07-28's `params._meta["io.modelcontextprotocol/clientInfo"]`), the user agent and the HTTP status. Workers Logs is on, so the lines can be read in the Cloudflare dashboard (the Worker's Logs tab) or live with `wrangler tail`.
- Alchemy state is local (`Alchemy.localState()`), in the `.alchemy/` folder of the checkout that deployed it. It is not in git.

## Results

| Harness | Version tested | `MCP-Protocol-Version` sent | Requests | Outcome |
|---|---|---|---|---|
| MCP TypeScript SDK client 2.4.0, `versionNegotiation: { mode: "auto" }` | 2.4.0 | `2026-07-28` | `server/discover`, `tools/list`, `tools/call` | Called `CreateProject`; got the reply |
| MCP TypeScript SDK client 2.4.0, `mode: "legacy"` | 2.4.0 | none | `initialize` with `protocolVersion: "2025-11-25"` | 400, `MCP-Protocol-Version header is required` (as expected) |
| Claude Code, headless (`claude -p --mcp-config`) | 2.1.332 (client info `claude-code` 2.1.332) | `2026-07-28` | `server/discover`, `tools/list`, `tools/call` | Called `CreateProject`; got the reply |
| OpenCode, `opencode run` with a temporary config | CLI 2.4.3 (client info `opencode` 2.6.0) | `2026-07-28` | `server/discover`, `tools/list`, `tools/call` | Called `CreateProject`; got the reply |
| Claude.ai (custom connector) | | | | **Not checked yet.** Connecting it needs the owner |

Neither Claude Code nor OpenCode fell back to the legacy 2025-11-25 protocol. Both sent 2026-07-28 on every request and called the tool, so neither needs the `createMcpHandler` fallback.

## Still open
- **Claude.ai:** the owner adds the Worker as a custom connector and calls the tool. Add its row above. If it sends only 2025-11-25 (an `initialize` with no `MCP-Protocol-Version` header, answered 400), file the `createMcpHandler` fallback ticket under [#1](https://github.com/clakr/noteit/issues/1), as #2 says.
