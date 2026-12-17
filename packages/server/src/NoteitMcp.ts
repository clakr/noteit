import * as DomainAi from "@alchemy.run/domain/Ai";
import { AgentApi } from "@noteit/domain/AgentApi.api";
import { McpProtocol, McpServer } from "effect/ai";
import * as Layer from "effect/Layer";

export const NoteitMcp = DomainAi.toMcp(AgentApi, { expose: ["CreateProject"] }).pipe(
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      name: "noteit",
      version: "0.0.0",
      path: "/mcp",
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);
