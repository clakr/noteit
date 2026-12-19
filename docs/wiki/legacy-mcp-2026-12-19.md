# Serving legacy MCP clients, checked live (2026-12-19)

Issue #10 (PR #27) added the 2025-11-25 fallback that [harness-protocols-2026-12-17.md](harness-protocols-2026-12-17.md) called for. `/mcp` sends 2026-07-28 requests to `DomainAi.toMcp` as before. 2025-era requests (decided by the MCP SDK's `isLegacyRequest`) go to the Agents SDK's `createMcpHandler`, which forwards `tools/list` and `tools/call` to the same Effect `McpServer` that `toMcp` fills. ADR 0007 records why. The PR branch was deployed with `pnpm run deploy` on the same URL. Only the Worker changed, and the deploy took 11 seconds with no view backfill.

## Checks on the deployed Worker

| Client | Protocol | Result |
| --- | --- | --- |
| Hand-written requests (curl, CLI's OAuth token) | 2025-11-25 | An `initialize` with no `MCP-Protocol-Version` header got 200 and negotiated `2025-11-25`. `tools/list` returned 42 tools, and `CreateProject` with another user's `spaceId` returned `isError: true` with `NoAccess`. |
| Hand-written requests (curl, CLI's OAuth token) | 2026-07-28 | `tools/list` returned the same 42 tool names, and the same call returned the same `NoAccess` rejection. |
| Claude.ai, as a custom connector | 2025-11-25 | The owner connected it, signed in with GitHub, approved the consent page and asked it to create a project. The project was created in the owner's space. |
| OpenCode (desktop app, after reloading its config) | 2026-07-28 | Listed all 42 tools, created a project, and got `NoAccess` back as a typed error for another user's space. |

- **Claude Code was not checked.** The owner uses OpenCode and wants nothing set up in Claude Code. Claude Code has no local noteit entry. `claude mcp list` does show the Claude.ai connector, because Claude Code picks up an account's Claude.ai connectors by itself. Removing it there would remove it from Claude.ai too, so it was left alone.
- **2026-07-28 requests need their own headers.** A hand-written request also needs `_meta` with `io.modelcontextprotocol/protocolVersion` (else -32602 "Required request metadata is missing"), plus an `Mcp-Method` header, and for `tools/call` an `Mcp-Name` header (else -32020).
- **Cloudflare's bot filter** answers Python's default `urllib` user agent with error 1010. Use curl for hand-written checks.
- **Throwaway projects:** "claude.ai check (delete me)" and "OpenCode check (delete me)" stay in the owner's space until the wipe ([data-wipe-2026-12-19.md](data-wipe-2026-12-19.md)).
