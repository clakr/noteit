import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import type * as HttpServerResponse from "effect/http/HttpServerResponse";

interface ClientInfo {
  readonly name?: string;
  readonly version?: string;
}

interface JsonRpcMessage {
  readonly method?: string;
  readonly params?: {
    readonly protocolVersion?: string;
    readonly clientInfo?: ClientInfo;
    readonly _meta?: { readonly "io.modelcontextprotocol/clientInfo"?: ClientInfo };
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
    const client = message?.params?.clientInfo ?? message?.params?._meta?.["io.modelcontextprotocol/clientInfo"];
    const exit = yield* Effect.exit(handler);
    yield* Effect.logInfo("mcp request").pipe(
      Effect.annotateLogs(
        defined({
          httpMethod: request.method,
          mcpProtocolVersion: request.headers["mcp-protocol-version"],
          rpcMethod: message?.method,
          initializeProtocolVersion: message?.params?.protocolVersion,
          clientName: client?.name,
          clientVersion: client?.version,
          userAgent: request.headers["user-agent"],
          status: Exit.isSuccess(exit) ? exit.value.status : "failed",
        }),
      ),
    );
    return yield* exit;
  });
