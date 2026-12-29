import * as DomainAi from "@alchemy.run/domain/Ai";
import { isLegacyRequest } from "@modelcontextprotocol/server";
import { AgentApi, AgentCalls } from "@noteit/domain/agent-api.api";
import { guideVersion } from "@noteit/domain/guide/guide-pages.generated";
import { McpProtocol, McpServer } from "effect/ai";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { GuideVersionedRegistry } from "./guide-version.ts";
import { LegacyMcp } from "./legacy-mcp.ts";

export const AgentMcp = DomainAi.toMcp(AgentApi, { expose: AgentCalls }).pipe(
  Layer.provide(GuideVersionedRegistry),
);

const GuideTool = DomainAi.toolName({ api: "AgentApi", name: "Guide", operation: "ask" });

export const McpInstructions =
  `noteit tracks your projects, tasks, notes, people and sources. Call ${GuideTool} with {"input":{}} first: ` +
  "its index explains how arguments nest under input, ids and retries and citing a source, lists every tool, " +
  'and names the topics to read when you need them, such as {"input":{"topic":"rejections"}} after a call is rejected. ' +
  `The guide's guideVersion is ${guideVersion}, and every reply starts with the current one. ` +
  "Remember the guideVersion you last read. If a reply shows a different one, read topic changes before your next write. " +
  "If you don't have one, read the guide. In scripts, always return guideVersion.";

const ServerInfo = { name: "noteit", version: "0.0.0", instructions: McpInstructions };
export const McpPath = "/mcp";

// Effect's request-scoped transport speaks only MCP 2026-07-28.
const ModernMcp = AgentMcp.pipe(
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      ...ServerInfo,
      path: McpPath,
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);

const LegacyAgentMcp = LegacyMcp.layer(AgentMcp, { ...ServerInfo, path: McpPath });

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
