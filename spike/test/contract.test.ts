// Contract: MCP and the CLI expose the same Api calls and answer with the same wire JSON.
import * as Domain from "@alchemy.run/domain";
import * as DomainAi from "@alchemy.run/domain/Ai";
import { toCli } from "@alchemy.run/domain/Cli";
import { NodeServices } from "@effect/platform-node";
import { expect, it } from "@effect/vitest";
import * as Console from "effect/Console";
import { McpProtocol, McpTest } from "effect/ai";
import * as Command from "effect/cli/Command";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { AgentApi, Noteit } from "../src/domain.ts";

const expose = ["CreateProject", "CreateTask"] as const;
const Model = Noteit.layer(Layer.empty).pipe(Layer.provide(Domain.InMemory));

const viaMcp = (projectId: string) =>
  Effect.gen(function* () {
    const mcp = yield* McpTest.makeClient(DomainAi.toMcp(AgentApi, { expose: [...expose] }), {
      protocols: [McpProtocol.v2026_07_28],
    });
    const names = (yield* mcp.listTools({})).tools.map((t) => t.name);
    const out: Array<unknown> = [];
    const call = (name: string, input: object) =>
      mcp.callTool({ name, arguments: { input } }).pipe(
        Effect.map((r: any) => JSON.parse(r.content[0].text)),
        Effect.tap((v) => Effect.sync(() => out.push(v))),
      );
    yield* call("AgentApi_CreateProject_send", { projectId, name: "P" });
    yield* call("AgentApi_CreateTask_send", { projectId, title: "a" });
    yield* call("AgentApi_CreateTask_send", { projectId, title: "b", parentId: "t-9" });
    return { names, out };
  }).pipe(Effect.scoped);

const viaCli = (projectId: string) =>
  Effect.gen(function* () {
    const cli = toCli(AgentApi, { name: "noteit", expose: [...expose] });
    const run = Command.runWith(cli, { version: "0" });
    const out: Array<unknown> = [];
    const push = (s: string) => void out.push(JSON.parse(s));
    const capture = Effect.provideService(Console.Console, { ...console, log: push, error: push });
    yield* run(["create-project", "--project-id", projectId, "--name", "P"]).pipe(capture);
    yield* run(["create-task", "--project-id", projectId, "--title", "a"]).pipe(capture);
    yield* run(["create-task", "--project-id", projectId, "--title", "b", "--parent-id", "t-9"]).pipe(
      capture,
      Effect.ignore,
    );
    return out;
  }).pipe(Effect.provide(Domain.protocolInProcess(AgentApi)), Effect.provide(NodeServices.layer));

it.effect("MCP and CLI expose the same Api", () =>
  Effect.gen(function* () {
    const mcp = yield* viaMcp("p-1");
    const cli = yield* viaCli("p-2");
    const strip = (v: any) => JSON.parse(JSON.stringify(v).replaceAll("p-1", "p-X").replaceAll("p-2", "p-X"));
    expect(mcp.names).toEqual(expose.map((n) => DomainAi.toolName({ api: "AgentApi", name: n, operation: "send" })));
    expect(strip(cli)).toEqual(strip(mcp.out));
    expect(mcp.out[2]).toEqual({ _tag: "NoSuchParent", parentId: "t-9" });
  }).pipe(Effect.provide(Model)),
);
