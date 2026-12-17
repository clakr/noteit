import * as Effect from "effect/Effect";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import { logMcpRequest } from "./McpRequestLog.ts";
import { NoteitMcp } from "./NoteitMcp.ts";

export const NoteitFetch = Effect.gen(function* () {
  const mcp = logMcpRequest(yield* HttpRouter.toHttpEffect(NoteitMcp).pipe(Effect.orDie));
  return Effect.gen(function* () {
    const request = yield* HttpServerRequest;
    const path = new URL(request.url, "http://localhost").pathname;
    if (path === "/mcp") return yield* mcp;
    return HttpServerResponse.text("Not Found", { status: 404 });
  });
});
