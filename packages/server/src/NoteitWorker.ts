import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainAi from "@alchemy.run/domain/Ai";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { AgentApi } from "@noteit/domain/AgentApi.api";
import { Noteit } from "@noteit/domain/Noteit.model";
import { McpProtocol, McpServer } from "effect/ai";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as HttpRouter from "effect/http/HttpRouter";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import { logMcpRequest } from "./McpRequestLog.ts";

const NoteitLive = Noteit.layer(Layer.empty).pipe(Layer.provide(DomainCloudflare.layerDurableObjects()));

const NoteitMcp = DomainAi.toMcp(AgentApi, { expose: ["CreateProject"] }).pipe(
  Layer.provide(
    McpServer.layerHttpRequestScoped({
      name: "noteit",
      version: "0.0.0",
      path: "/mcp",
      protocols: [McpProtocol.v2026_07_28],
    }),
  ),
);

export default class NoteitWorker extends Cloudflare.Worker<NoteitWorker>()(
  "NoteitWorker",
  {
    main: import.meta.url,
    workersDev: { enabled: true, previewsEnabled: false },
  },
  Effect.gen(function* () {
    const mcp = yield* HttpRouter.toHttpEffect(NoteitMcp).pipe(Effect.orDie);
    return {
      fetch: Effect.gen(function* () {
        const request = yield* HttpServerRequest;
        const path = new URL(request.url, "http://localhost").pathname;
        const body = request.method === "POST" ? yield* Effect.orElseSucceed(request.text, () => "") : "";
        const respond = path === "/mcp" ? mcp : Effect.succeed(HttpServerResponse.text("Not Found", { status: 404 }));
        return yield* respond.pipe(
          Effect.onExit((exit) =>
            logMcpRequest({
              method: request.method,
              path,
              headers: request.headers,
              body,
              status: Exit.isSuccess(exit) ? exit.value.status : "failed",
            }),
          ),
        );
      }),
    };
  }).pipe(Effect.provide(NoteitLive)),
) {}
