import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type * as Headers from "effect/http/Headers";

const Implementation = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
  version: Schema.optionalKey(Schema.String),
});

const Message = Schema.Struct({
  method: Schema.optionalKey(Schema.String),
  params: Schema.optionalKey(
    Schema.Struct({
      protocolVersion: Schema.optionalKey(Schema.String),
      clientInfo: Schema.optionalKey(Implementation),
      _meta: Schema.optionalKey(
        Schema.Struct({
          "io.modelcontextprotocol/protocolVersion": Schema.optionalKey(Schema.String),
          "io.modelcontextprotocol/clientInfo": Schema.optionalKey(Implementation),
        }),
      ),
    }),
  ),
});

const Body = Schema.fromJsonString(Schema.Union([Message, Schema.Array(Message)]));
const decodeBody = Schema.decodeUnknownOption(Body);

/**
 * Log what a client says about itself on any HTTP request: the path, the
 * `MCP-Protocol-Version` and `Mcp-Method` headers, the JSON-RPC method of
 * each message, the `protocolVersion` an `initialize` asks for, the version a
 * 2026-07-28 request claims in its `_meta`, the client's name and version
 * (from `initialize` or that `_meta`), the user agent, and the response status.
 */
export const logMcpRequest = Effect.fn("McpRequestLog.log")(function* (request: {
  readonly method: string;
  readonly path: string;
  readonly headers: Headers.Headers;
  readonly body: string;
  readonly status: number | "failed";
}) {
  const messages = decodeBody(request.body).pipe(
    Option.map((decoded) => (Array.isArray(decoded) ? decoded : [decoded])),
  );
  const common = {
    httpMethod: request.method,
    path: request.path,
    status: request.status,
    mcpProtocolVersionHeader: request.headers["mcp-protocol-version"] ?? null,
    mcpMethodHeader: request.headers["mcp-method"] ?? null,
    userAgent: request.headers["user-agent"] ?? null,
  };
  if (Option.isNone(messages) || messages.value.length === 0) {
    yield* Effect.logInfo("mcp request", { ...common, method: null, bodyParsed: false });
    return;
  }
  for (const message of messages.value) {
    const params = message.params;
    const client = params?.clientInfo ?? params?._meta?.["io.modelcontextprotocol/clientInfo"];
    yield* Effect.logInfo("mcp request", {
      ...common,
      method: message.method ?? null,
      initializeProtocolVersion: params?.protocolVersion ?? null,
      metaProtocolVersion: params?._meta?.["io.modelcontextprotocol/protocolVersion"] ?? null,
      clientName: client?.name ?? null,
      clientVersion: client?.version ?? null,
    });
  }
});
