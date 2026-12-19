# Legacy MCP clients are served through the Agents SDK, answered by the same Effect MCP server

Claude.ai speaks only MCP 2025-11-25, and `DomainAi.toMcp` on Effect's request-scoped transport speaks only 2026-07-28 ([harness protocols](../wiki/harness-protocols-2026-12-17.md)). So `/mcp` routes each request by protocol, with the MCP SDK's `isLegacyRequest` (the check its own `createMcpHandler` routes by): 2026-07-28 requests keep going to `toMcp`, and 2025-era requests go to the Agents SDK's `createMcpHandler`, stateless. The legacy handler has no tools of its own: its `tools/list` and `tools/call` go to an Effect `McpServer` filled by the same `toMcp` registration (which registers `DomainAi.toToolkit`'s tools). Both protocols therefore list the same tools and give the same replies and typed rejections, and a call added to the Agent Api reaches both without another edit.

## Considered Options

- **Register each tool on the MCP SDK's server by hand** (the 2026-12-17 spike): its glue drifted from `toMcp` within a day, so per-tool code is ruled out.
- **Encode `toToolkit`'s results for the MCP SDK ourselves**: no per-tool code, but it would copy how Effect's `McpServer` turns a success or a rejection into a tool result (content, `structuredContent`, `isError`, the error `_meta`), and the copy could drift. Forwarding to `McpServer.callTool` keeps one encoder.
- **Effect's own 2025-11-25 support** (`McpServer.layerHttp`): it keeps sessions in memory in one long-lived server, which a Worker can't promise across requests or isolates. The request-scoped transport refuses sessionful protocols.

## Consequences

- The Worker bundles the MCP SDK, zod and the Agents SDK beside Effect's MCP server, only for legacy clients. When Claude.ai speaks 2026-07-28, the legacy path and those dependencies can go.
- Legacy serving is stateless: each request gets a fresh server, so a `tools/call` doesn't know the client info its `initialize` sent. Effect's server is told an unknown client; the request log still records the real one from the `initialize`.
- A 2026-07-28 result carries the server info in its `_meta`; a 2025-11-25 result doesn't, since that protocol sends it once in the `initialize` reply. Everything else in a result is the same.
- OAuth, the actor, consent and the `spaceId` check sit in front of both paths, so they don't depend on the protocol.
