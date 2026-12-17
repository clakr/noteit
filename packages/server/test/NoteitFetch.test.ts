import * as Domain from "@alchemy.run/domain";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { Noteit } from "@noteit/domain/Noteit.model";
import { expect, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpEffect from "effect/http/HttpEffect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as References from "effect/References";
import { NoteitFetch } from "../src/NoteitFetch.ts";

const url = "http://noteit.test/mcp";

const serve = Effect.gen(function* () {
  const fetch = yield* NoteitFetch;
  const logged: Array<Record<string, unknown>> = [];
  const capture = Logger.make(({ fiber }) => {
    logged.push({ ...fiber.getRef(References.CurrentLogAnnotations) });
  });
  const context = Context.add(yield* Effect.context<never>(), Logger.CurrentLoggers, new Set([capture]));
  const handler = HttpEffect.toWebHandlerWith<never, Effect.Services<typeof fetch>>(context)(fetch);
  return { handler: (request: Request) => handler(request), logged };
}).pipe(Effect.provide(Noteit.layer(Layer.empty).pipe(Layer.provide(Domain.InMemory))));

const connect = (handler: (request: Request) => Promise<Response>) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const client = new Client({ name: "test-client", version: "0.0.0" }, { versionNegotiation: { mode: "auto" } });
      await client.connect(
        new StreamableHTTPClientTransport(new URL(url), { fetch: (input, init) => handler(new Request(input, init)) }),
      );
      return client;
    }),
    (client) => Effect.promise(() => client.close()),
  );

it.effect("serves CreateProject over MCP and records the protocol version", () =>
  Effect.gen(function* () {
    const { handler, logged } = yield* serve;
    const client = yield* connect(handler);
    const { tools } = yield* Effect.promise(() => client.listTools());
    expect(tools.map((tool) => tool.name)).toEqual(["AgentApi_CreateProject_send"]);

    const create = () =>
      Effect.promise(() =>
        client.callTool({
          name: "AgentApi_CreateProject_send",
          arguments: { input: { projectId: "p-1", name: "Placeholder project" } },
        }),
      );
    expect(yield* create()).toMatchObject({ structuredContent: { reply: { projectId: "p-1" } } });
    const rejected = (yield* create()) as { isError?: boolean; content: Array<{ text: string }> };
    expect(rejected.isError).toBe(true);
    expect(JSON.parse(rejected.content[0]!.text)).toEqual({ _tag: "ProjectExists", projectId: "p-1" });

    expect(logged).toContainEqual(
      expect.objectContaining({ mcpProtocolVersion: "2026-07-28", rpcMethod: "tools/call", clientName: "test-client", status: 200 }),
    );
  }).pipe(Effect.scoped),
);

it.effect("answers 400 to a legacy initialize with no MCP-Protocol-Version header, and records it", () =>
  Effect.gen(function* () {
    const { handler, logged } = yield* serve;
    const response = yield* Effect.promise(() =>
      handler(
        new Request(url, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "legacy", version: "1" } },
          }),
        }),
      ),
    );
    expect(response.status).toBe(400);
    expect(logged).toEqual([
      expect.objectContaining({
        rpcMethod: "initialize",
        initializeProtocolVersion: "2025-11-25",
        clientName: "legacy",
        status: 400,
      }),
    ]);
    expect(logged[0]).not.toHaveProperty("mcpProtocolVersion");
  }),
);
