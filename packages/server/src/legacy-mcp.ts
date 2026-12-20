import {
  ProtocolError,
  Server,
  specTypeSchemas,
  type StandardSchemaV1Sync,
} from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { McpSchema, McpServer } from "effect/ai";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

export const LegacyProtocolVersion = "2025-11-25";

// Stateless legacy serving answers each request with a fresh server, so a
// `tools/call` never sees the `initialize` that named the client.
const UnknownClient = { name: "unknown", version: "unknown" };
const LegacyClientId = 0;

const encodeTools = Schema.encodeUnknownEffect(Schema.toCodecJson(McpSchema.ListToolsResult));
const encodeResult = Schema.encodeUnknownEffect(Schema.toCodecJson(McpSchema.CallToolResult));
const decodeCall = Schema.decodeUnknownEffect(McpSchema.CallTool.payloadSchema);

const legacyClient = McpSchema.McpServerClient.of({
  clientId: LegacyClientId,
  protocolVersion: LegacyProtocolVersion,
  clientCapabilities: {},
  clientInfo: UnknownClient,
  initializePayload: {
    protocolVersion: LegacyProtocolVersion,
    capabilities: {},
    clientInfo: UnknownClient,
  },
  getClient: Effect.die("Stateless legacy MCP serving has no channel back to the client"),
});

const asSpec =
  <A>(schema: StandardSchemaV1Sync<unknown, A>, what: string) =>
  (encoded: unknown) => {
    const checked = schema["~standard"].validate(encoded);
    return checked.issues === undefined
      ? Effect.succeed(checked.value)
      : Effect.die(`${what} doesn't match the MCP SDK's schema: ${checked.issues[0]?.message}`);
  };

const toProtocolError = (error: McpSchema.McpErrorBase | Schema.SchemaError) =>
  Schema.isSchemaError(error)
    ? new ProtocolError(McpSchema.INVALID_PARAMS_ERROR_CODE, error.message)
    : new ProtocolError(error.code, error.message, error.data);

export interface LegacyMcpOptions {
  readonly name: string;
  readonly version: string;
  readonly instructions: string;
  readonly path: string;
}

export class LegacyMcp extends Context.Service<
  LegacyMcp,
  { readonly fetch: (request: Request) => Effect.Effect<Response> }
>()("@noteit/server/legacy-mcp/LegacyMcp") {
  static readonly layer = <E, R>(tools: Layer.Layer<never, E, R>, options: LegacyMcpOptions) =>
    Layer.effect(
      LegacyMcp,
      Effect.gen(function* () {
        const registry = yield* McpServer.McpServer;
        const listTools = encodeTools(
          new McpSchema.ListToolsResult({ tools: registry.tools.map(({ tool }) => tool) }),
        ).pipe(Effect.orDie, Effect.flatMap(asSpec(specTypeSchemas.ListToolsResult, "tools/list")));
        const callTool = (params: unknown) =>
          decodeCall(params).pipe(
            Effect.flatMap(registry.callTool),
            Effect.provideService(McpSchema.McpServerClient, legacyClient),
            Effect.mapError(toProtocolError),
            Effect.flatMap((result) => Effect.orDie(encodeResult(result))),
            Effect.flatMap(asSpec(specTypeSchemas.CallToolResult, "tools/call")),
          );

        return LegacyMcp.of({
          fetch: Effect.fnUntraced(function* (request: Request) {
            const run = Effect.runPromiseWith(
              Context.add(
                yield* Effect.context<never>(),
                HttpServerRequest.HttpServerRequest,
                HttpServerRequest.fromWeb(request),
              ),
            );
            const handler = createMcpHandler(
              () => {
                const server = new Server(
                  { name: options.name, version: options.version },
                  { capabilities: { tools: {} }, instructions: options.instructions },
                );
                server.setRequestHandler("tools/list", () => run(listTools));
                server.setRequestHandler("tools/call", ({ params }) => run(callTool(params)));
                return server;
              },
              { route: options.path, corsOptions: false },
            );
            return yield* Effect.promise(() => handler.fetch(request));
          }),
        });
      }),
    ).pipe(Layer.provide(tools), Layer.provide(Layer.fresh(McpServer.McpServer.layer)));
}
