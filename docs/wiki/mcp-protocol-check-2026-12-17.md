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
| Claude.ai (custom connector, added by the owner in the browser) | client info `Anthropic` 1.0.0, user agent `python-httpx/0.28.1` | `2025-11-25` | `initialize` with `protocolVersion: "2025-11-25"` | **400.** The UI said "noteit doesn't seem to be a connector that Claude supports". The connector stays listed in settings but isn't connected |

**Claude.ai, confirmed on a second deploy (2026-12-17).** Later, the old connector showed as "Connected" and listed `AgentApi_CreateProject_send`. The owner redeployed, ran `wrangler tail` and added a new connector. Claude.ai sent `initialize` with 2025-11-25 twice, got a 400 both times, then sent the same four OAuth discovery probes (all 404). It never retried with 2026-07-28, and the UI again said the connector isn't supported. The "Connected" status was stale: no request backed it.

Claude Code and OpenCode sent 2026-07-28 on every request and called the tool. Claude.ai speaks only 2025-11-25, so `toMcp` alone can't serve it, and the `createMcpHandler` fallback (`DomainAi.toToolkit` served through the Agents SDK, which speaks both versions) is needed. It is filed as [#10](https://github.com/clakr/noteit/issues/10) under [#1](https://github.com/clakr/noteit/issues/1).

## Claude.ai probes OAuth discovery
After the 400, Claude.ai probed for OAuth. Every probe got a 404, because the skeleton has no auth:
- `GET /.well-known/oauth-protected-resource/mcp`
- `GET /.well-known/oauth-protected-resource`
- `GET /.well-known/oauth-authorization-server`
- `POST /register` (Dynamic Client Registration)

This matters for [#3](https://github.com/clakr/noteit/issues/3). Claude.ai looks for protected resource metadata (path-suffixed first, then at the root), then authorization server metadata, then registers itself as a client. So the OAuth server has to serve those discovery documents and accept dynamic registration, or Claude.ai can't get its own OAuth client. Note that spec 2026-07-28 deprecates Dynamic Client Registration (see [cloudflare-mcp](cloudflare-mcp.md)), but Claude.ai, which speaks 2025-11-25, still uses it.

## Torn down (2026-12-17)
The owner tore the deployment down with `alchemy destroy --stage prod` after the second check. The Worker, its Durable Object and both Workflows are gone, and the URL answers 404 (Cloudflare error code 1042). Testing [#10](https://github.com/clakr/noteit/issues/10) needs a redeploy. Because the stage's local state was removed, a redeploy will probably get a new URL, so the Claude.ai connector has to be added again. Run `wrangler tail` before connecting so every request is captured.
