# Which MCP protocol each harness speaks (2026-12-17)

The protocol risk check from issue #1, done for issue #2 on branch `issue-2-redo`. `DomainAi.toMcp` with `McpServer.layerHttpRequestScoped` speaks only MCP 2026-07-28, and answers 400 to a request with no `MCP-Protocol-Version` header. This page records what each harness sent to a deployed walking skeleton.

## Setup
- **Worker:** the walking skeleton (`packages/server/src/NoteitWorker.ts`), deployed with `alchemy deploy` to the owner's Cloudflare account on `workers.dev`. It serves one tool, `AgentApi_CreateProject_send`, at `/mcp`, with no auth.
- **Logging:** for every HTTP request, the Worker logs the path, the `MCP-Protocol-Version` and `Mcp-Method` headers, the JSON-RPC method, the `protocolVersion` of an `initialize`, the protocol version and client info in a 2026-07-28 request's `_meta`, the user agent and the response status (`packages/server/src/McpRequestLog.ts`). The results below come from `wrangler tail`.
- **Connecting:** each harness was connected with a one-off config, not its global config.
  - Claude Code: `claude -p --mcp-config <file> --strict-mcp-config --allowedTools mcp__noteit__AgentApi_CreateProject_send`
  - OpenCode: an `opencode.json` with `mcp.servers.noteit` (`type: remote`, `oauth: false`) in a scratch directory, then `opencode run --standalone`
- **The call:** each harness was asked to call the tool once with `{ "commandId": "<id>", "input": { "projectId": "<id>", "name": "<name>" } }`.

## Results

| Harness | Version | `MCP-Protocol-Version` | Methods sent | Outcome |
| --- | --- | --- | --- | --- |
| Claude Code | 2.1.332 (`sdk-cli`) | `2026-07-28` | `server/discover`, `tools/list`, `tools/call` | Called the tool. Project created (200). |
| OpenCode | 2.6.1 | `2026-07-28` | `server/discover`, `tools/list`, `tools/call` | Called the tool. Project created (200). |
| OpenCode | 2.4.3 | `2026-07-28` | `server/discover`, `tools/list`, `tools/call` | Called the tool. Project created (200). |
| Claude.ai | not yet tested | | | |

- No `initialize` was sent by Claude Code or OpenCode. Each request carried `io.modelcontextprotocol/protocolVersion: 2026-07-28` and `io.modelcontextprotocol/clientInfo` in `params._meta`, which named the client as `claude-code` or `opencode` with its version.
- User agents: `claude-code/2.1.332 (sdk-cli, agent-sdk/0.3.301)` and `opencode/latest/<version>/cli`.
- OpenCode's docs say its default `protocol: auto` probes with `server/discover` and falls back to `initialize` only when the server doesn't support 2026-07-28. ([docs](https://opencode.ai/docs/mcp-servers#protocol-version))
- A request without the header gets 400 with JSON-RPC error `-32020` ("MCP-Protocol-Version header is required"). A 2026-07-28 request also needs an `Mcp-Method` header that matches its method, or it gets the same code.

## Still open
- Claude.ai: not yet connected.
- Whether a legacy-only fallback (`createMcpHandler`) is needed depends on Claude.ai's result. Claude Code and OpenCode don't need it.
