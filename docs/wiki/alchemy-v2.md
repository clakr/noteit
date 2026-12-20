# Alchemy v2 and Alchemy Domain

Research done by a subagent on 2026-12-17. This records what the sources said on that date, not how things are today.

## Version
- On 2026-12-17, `alchemy@latest` on npm was `2.0.0-beta.88`, published 2026-12-03. v2 is built on Effect ("Infrastructure as Effects"), and beta.85 moved it to Effect 4.1. ([beta.85 notes](https://alchemy.run/blog/2026-11-01-beta-85))
- Since beta.84 there is one package per provider, such as `@alchemy.run/cloudflare`, installed next to `alchemy`. ([beta.84 notes](https://alchemy.run/blog/2026-10-22-beta-84))
- On 2026-12-17 the owner accepted building on the beta, pinned, and expecting breaking upgrades. See [grilling session](grilling-session-2026-12-17.md).

## Alchemy Domain (`@alchemy.run/domain`)
- An event-sourced, DDD-style modelling layer. ([docs](https://alchemy.run/domain))
  - **Write side:** Commands (input, events, rejections, reply), Events, and Aggregates with a pure `decide` plus `invariants` and `transitions`. Decisions handle commands that span several aggregates.
  - **Read side:** Views, Projections, Streams and Queries.
  - **Reactions:** Policies and Sagas.
  - **Also:** External Systems, `Domain.Api` (the public surface for one kind of client), Rewrite, Compaction, and Vault/crypto-shredding.
- **Testing:** Stories ("given / when / then", run in memory) and `Verify.model`, which checks invariants across states and short command sequences.
- **On Cloudflare:** each aggregate runs as one Durable Object, via `DomainCloudflare.layerDurableObjects()`.
- **Recommended layout** ([docs](https://alchemy.run/domain/project-layout)):
  - one file per building block, named noun + kind (`X.command.ts`, `X.aggregate.ts`, `X.view.ts`, `X.api.ts`)
  - one folder per subdomain
  - `packages/domain` imports only `@alchemy.run/domain` and `effect`
  - `packages/server` hosts the model on Durable Objects
  - `packages/web` uses foldkit or Effect UI
  - `alchemy.run.ts` at the root is the composition root

## One Api, three interfaces
- **MCP:** `DomainAi.toMcp(Api, { expose })` registers commands and reads as MCP tools on Effect's `McpServer`. On Workers it uses `McpServer.layerHttpRequestScoped` with the sessionless `McpProtocol.v2026_07_28`. Auth reuses the Api's session middleware. ([docs](https://alchemy.run/domain/mcp))
- **What its MCP couldn't do on 2026-12-17:**
  - `tools/list` is not filtered per caller.
  - There is no approval or elicitation step for dangerous writes.
  - `watch` and `events` are not exposed as tools.
- **HTTP/OpenAPI:** `DomainHttp.toHttpApi` (`/domain/http-api`).
- **CLI:** for "a person or an agent" (`/domain/cli`).
- **Skill:** `pnpx skills add alchemy-run/alchemy --skill alchemy-domain`. It's installed through `skills add`, not TanStack Intent.

## Cloudflare coverage
- Covers Workers, Durable Objects, D1, R2 (including presigned URLs), KV, Queues, Workflows, Containers, Vectorize, Workers AI, AI Gateway, Access, Email, and more. ([llms.txt](https://alchemy.run/llms.txt))
- There is **no resource that wraps the Cloudflare Agents SDK**. It only works alongside it through `@cloudflare/vite-plugin`. Alchemy's MCP is Effect-native and separate from Cloudflare's; see [cloudflare-mcp](cloudflare-mcp.md).

## Alchemy AI
- `@alchemy.run/ai`: an `AI.Process` is prose that mentions tools, models, and Domain commands and views. Sessions run on Durable Objects. The harness layer is `Pi.HarnessLive` or `OpenCode.HarnessLive`. ([docs](https://alchemy.run/ai/what-is-alchemy-ai))
- This hadn't been considered for noteit as of 2026-12-17. It might be relevant to delegation stage (b) in the [design](../design.md).
