# How agents and chat clients reach noteit

Research done by a subagent on 2026-12-17, plus the owner's choices on the same day.

## MCP Apps (UI inside chat)
- The standard is **MCP Apps**, extension `io.modelcontextprotocol/ui`. It came from SEP-1865 and was announced 2026-01-26. ([announcement](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/))
- **How it works:** a tool sets `_meta.ui.resourceUri: "ui://..."`. The resource has MIME type `text/html;profile=mcp-app`, runs in a sandboxed iframe, and talks to the host over a postMessage JSON-RPC bridge. The SDK is `@modelcontextprotocol/ext-apps`.
- **OpenAI:** the OpenAI Apps SDK says ChatGPT implements MCP Apps. `window.openai` is kept as a set of extras. ([OpenAI docs](https://developers.openai.com/apps-sdk/mcp-apps-in-chatgpt))
- **Which clients render it** on 2026-12-17 ([matrix](https://modelcontextprotocol.io/extensions/client-matrix)):

  | Support | Clients |
  | --- | --- |
  | Yes | Claude web, Claude Desktop, ChatGPT, VS Code Copilot, M365 Copilot, Goose, Cursor, Glean |
  | Partial | Kiro, Cherry Studio |
  | No | **Claude Code, OpenCode** |
  | Not listed (unconfirmed) | Codex |

## Options that work across harnesses
- **Remote MCP:** the only option that works in chat products with OAuth.
- **CLI + Agent Skill (`SKILL.md`, [agentskills.io](https://agentskills.io)):** the most portable choice across coding harnesses (Claude Code, Codex, OpenCode, Cursor). It doesn't work in chat-only hosts.
- **HTTP + OpenAPI:** works anywhere you can make requests, but has no standard OAuth discovery.
- **Skills over MCP:** extension `io.modelcontextprotocol/skills`.

## Decisions (owner, 2026-12-17)
- Writes come through one Alchemy `Domain.Api` served as remote MCP, as a CLI with an Agent Skill, and as HTTP. See [alchemy-v2](alchemy-v2.md).
- Reads come in this order:
  1. a web app (React + TanStack, tentative; settled and shipped read-only on 2026-12-22, see [web app](web-app-2026-12-22.md))
  2. MCP Apps
  3. later, desktop, widgets and mobile, with a PWA for push reminders
- The owner ruled out OpenCode's browse MCP, because it doesn't move with them to other harnesses.
- Full reasoning: [`docs/design.md`](../design.md), as of `clakr/noteit@19b9926`.
