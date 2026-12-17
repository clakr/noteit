# Cloudflare remote MCP, OAuth and file uploads

Research done by a subagent on 2026-12-17.

## Cloudflare Agents SDK
- Agents SDK v0.20.0 (changelog 2026-07-27) added MCP spec **2026-07-28**, which is stateless. `McpAgent` was deprecated and feature-frozen. ([changelog](https://developers.cloudflare.com/changelog/post/2026-07-27-agents-sdk-v0.20.0-mcp-sdk-v2))
- **Pattern:** `createMcpHandler(factory)` from `agents/mcp/server`. The factory returns a fresh `McpServer` from `@modelcontextprotocol/server` (MCP SDK v2) on every request.
- **Legacy support:** `createLegacyMcpHandler` covers servers that still depend on sessions. ([migration guide](https://developers.cloudflare.com/agents/model-context-protocol/guides/migrate-to-mcp-sdk-v2))
- **Deprecated in spec 2026-07-28:** Roots, Sampling, Logging, HTTP+SSE, and Dynamic Client Registration.
- **Not decided as of 2026-12-17:** noteit's design serves MCP from Alchemy's `DomainAi.toMcp` (see [alchemy-v2](alchemy-v2.md)), not from Cloudflare's `createMcpHandler`. Nobody has yet compared the two in detail.

## OAuth
- `@cloudflare/workers-oauth-provider` is split into two roles, normally two Workers. ([docs](https://developers.cloudflare.com/agents/model-context-protocol/authorization/))
  - `OAuthAuthorizationServer` handles `/authorize` and stores tokens in `OAUTH_KV`. It supports Client ID Metadata Documents, and Dynamic Client Registration is optional.
  - `OAuthResourceServer` wraps the MCP handler and validates tokens over a Service Binding.
- Other options: Cloudflare Access, Stytch, Auth0, WorkOS, Descope.
- On 2026-12-17 the owner chose OAuth with one client per agent (so every write records which agent made it), plus personal tokens for the CLI.
- Later on 2026-12-17 the owner ruled out Cloudflare Access for authentication, because its settings apply to the whole account rather than to one project.

## File uploads
- File upload is not part of the core MCP spec. A working group is drafting it (SEP-2356), not finalised as of 2026-12-17. ([working group](https://modelcontextprotocol.io/community/working-groups/file-uploads.md))
- **Claude's beta extension** `io.modelcontextprotocol/files`:
  - **Flow:** the tool returns `input_required` with a presigned target, Anthropic PUTs the file there, then calls the tool again.
  - **Needs:** a **Connectors Directory listing** and approved storage hosts.
  - **Limits:** 10 files per call. ([docs](https://claude.com/docs/connectors/building/files.md))
- **Common workarounds:** base64 arguments (small files only), and presigned upload URLs.
- On 2026-12-17 the owner chose presigned R2 upload URLs, because they work in every harness. That replaces the old Todoist web-UI screenshot upload that `delegate-tasks` used ([delegate-tasks](delegate-tasks.md)).
