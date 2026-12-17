# spike/mcp (throwaway)

- `npx vitest run`: the Project story (`test/project.story.test.ts`) and the MCP↔CLI contract test (`test/contract.test.ts`), in memory.
- `ALCHEMY_PROFILE=spike-local-none npx alchemy dev --stage spike`: local workerd + Durable Objects on :1337. Never `alchemy deploy`.
  - `node scripts/call.mjs http://localhost:1337/alchemy/mcp p-1 auto` (DomainAi.toMcp)
  - `node scripts/call.mjs http://localhost:1337/cf/mcp p-1 auto|legacy` (createMcpHandler)
