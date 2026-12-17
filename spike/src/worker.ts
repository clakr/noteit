import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainAi from "@alchemy.run/domain/Ai";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { McpProtocol, McpServer } from "effect/ai";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { AgentApi, Noteit } from "./domain.ts";
import { cfMcpHandler } from "./cf-mcp.ts";

export const expose = ["CreateProject", "CreateTask"] as const;

const NoteitLive = Noteit.layer(Layer.empty).pipe(
  Layer.provide(DomainCloudflare.layerDurableObjects()),
);

// (a) Alchemy: DomainAi.toMcp on Effect's request-scoped McpServer.
const AlchemyMcp = DomainAi.toMcp(AgentApi, { expose: [...expose] }).pipe(
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      name: "noteit-alchemy",
      version: "0.0.0",
      path: "/alchemy/mcp",
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);

export default class SpikeWorker extends Cloudflare.Worker<SpikeWorker>()(
  "SpikeWorker",
  { main: import.meta.url },
  Effect.gen(function* () {
    const alchemyMcp = yield* HttpRouter.toHttpEffect(AlchemyMcp).pipe(Effect.orDie);
    // (b) Cloudflare: createMcpHandler, tools call AgentApi.clientInProcess.
    const cf = yield* cfMcpHandler;
    return {
      fetch: Effect.gen(function* () {
        const request = yield* HttpServerRequest;
        const path = new URL(request.url, "http://localhost").pathname;
        if (path.startsWith("/alchemy/")) return yield* alchemyMcp;
        if (path === "/cf/mcp") return yield* cf;
        return HttpServerResponse.text("Not Found", { status: 404 });
      }),
    };
  }).pipe(Effect.provide(NoteitLive)),
) {}
