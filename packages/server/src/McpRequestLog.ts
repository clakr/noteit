import * as Effect from "effect/Effect";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import type * as HttpServerResponse from "effect/http/HttpServerResponse";

interface JsonRpcMessage {
  readonly method?: string;
  readonly params?: {
    readonly protocolVersion?: string;
    readonly clientInfo?: { readonly name?: string; readonly version?: string };
  };
}

const firstMessage = (body: unknown): JsonRpcMessage | undefined => {
  const message = Array.isArray(body) ? body[0] : body;
  return typeof message === "object" && message !== null ? (message as JsonRpcMessage) : undefined;
};

const defined = (fields: Record<string, string | number | undefined>) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

export const logMcpRequest = <E, R>(handler: Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest;
    const body = request.method === "POST" ? yield* request.json.pipe(Effect.orElseSucceed(() => undefined)) : undefined;
    const message = firstMessage(body);
    const response = yield* handler;
    yield* Effect.logInfo("mcp request").pipe(
      Effect.annotateLogs(
        defined({
          httpMethod: request.method,
          mcpProtocolVersion: request.headers["mcp-protocol-version"],
          rpcMethod: message?.method,
          initializeProtocolVersion: message?.params?.protocolVersion,
          clientName: message?.params?.clientInfo?.name,
          clientVersion: message?.params?.clientInfo?.version,
          userAgent: request.headers["user-agent"],
          status: response.status,
        }),
      ),
    );
    return response;
  });
