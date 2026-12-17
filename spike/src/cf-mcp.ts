import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import * as Effect from "effect/Effect";
import { HttpServerRequest, toWeb } from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Schema from "effect/Schema";
import { AgentApi, CreateProject, CreateTask } from "./domain.ts";

const inputOf = <S extends Schema.Top>(s: S) =>
  Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(s as any)) as any;

// Same Api, served by Cloudflare's createMcpHandler. Tool names mirror DomainAi.toolName.
export const cfMcpHandler = Effect.gen(function* () {
  const services = yield* Effect.context<any>();
  const run = <A>(f: (api: any) => Effect.Effect<A, any, any>) =>
    Effect.runPromiseWith(services)(
      Effect.scoped(Effect.flatMap(AgentApi.clientInProcess, f)).pipe(
        Effect.map((receipt: any) => ({
          content: [{ type: "text" as const, text: JSON.stringify(receipt) }],
          structuredContent: receipt,
        })),
        Effect.catch((e: any) =>
          Effect.succeed({ isError: true, content: [{ type: "text" as const, text: JSON.stringify(e) }] }),
        ),
      ) as Effect.Effect<any>,
    );

  const handler = createMcpHandler(
    () => {
      const server = new McpServer({ name: "noteit-cf", version: "0.0.0" });
      for (const cmd of [CreateProject, CreateTask] as const) {
        // Same wire shape as DomainAi.toMcp: the command's RPC payload { commandId?, input, consistency? }.
        server.registerTool(
          `AgentApi_${cmd.tag}_send`,
          { description: cmd.annotations.description, inputSchema: inputOf(cmd.rpc.payloadSchema) },
          ({ input, ...options }: any) => run((api) => api[cmd.tag](input, options)),
        );
      }
      return server;
    },
    { route: "/cf/mcp" },
  );

  return Effect.gen(function* () {
    const req = yield* HttpServerRequest;
    const web = yield* toWeb(req);
    const res = yield* Effect.promise(() => handler.fetch(web));
    return HttpServerResponse.fromWeb(res);
  }).pipe(Effect.orDie);
});
