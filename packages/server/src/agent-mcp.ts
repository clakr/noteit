import * as DomainAi from "@alchemy.run/domain/Ai";
import { isLegacyRequest } from "@modelcontextprotocol/server";
import { AgentApi, AgentCalls } from "@noteit/domain/agent-api.api";
import { McpProtocol, McpServer } from "effect/ai";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { LegacyMcp } from "./legacy-mcp.ts";

/** The Agent Api's tools, one per call agents can make, for an MCP transport to serve. */
export const AgentMcp = DomainAi.toMcp(AgentApi, { expose: AgentCalls });

const GuideTool = DomainAi.toolName({ api: "AgentApi", name: "Guide", operation: "ask" });

/** What both MCP paths tell an agent on connect. */
export const McpInstructions =
  `noteit tracks your projects, tasks, notes and people. Call ${GuideTool} with {"input":{}} first: ` +
  "it explains every tool, how arguments nest under input, ids and retries, consistency and file uploads.";

const ServerInfo = { name: "noteit", version: "0.0.0", instructions: McpInstructions };
export const McpPath = "/mcp";

/** `AgentMcp` over Effect's request-scoped transport, which speaks only MCP 2026-07-28. */
const ModernMcp = AgentMcp.pipe(
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      ...ServerInfo,
      path: McpPath,
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);

/** `AgentMcp` for legacy 2025-11-25 clients, through the Agents SDK. */
const LegacyAgentMcp = LegacyMcp.layer(AgentMcp, { ...ServerInfo, path: McpPath });

/**
 * The one MCP endpoint. A 2025-era request (an `initialize` with no
 * `MCP-Protocol-Version` header, or one naming a 2025 revision) goes to
 * {@link LegacyMcp}; a 2026-07-28 request goes to `toMcp` on Effect's
 * transport. The MCP SDK's `isLegacyRequest` makes the call, the same check
 * its own `createMcpHandler` routes by.
 */
export const AgentMcpEndpoint = Effect.gen(function* () {
  const modern = yield* HttpRouter.toHttpEffect(ModernMcp).pipe(Effect.orDie);
  const legacy = Context.get(yield* Layer.build(LegacyAgentMcp), LegacyMcp);
  return (request: Request) =>
    Effect.promise(() => isLegacyRequest(request)).pipe(
      Effect.flatMap((isLegacy) =>
        isLegacy
          ? legacy.fetch(request)
          : modern.pipe(
              Effect.provideService(
                HttpServerRequest.HttpServerRequest,
                HttpServerRequest.fromWeb(request),
              ),
              Effect.map((response) => HttpServerResponse.toWeb(response)),
            ),
      ),
    );
});
