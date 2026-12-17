// Usage: node scripts/call.mjs <url> <projectId> [legacy|auto]
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const [url, projectId, mode = "auto"] = process.argv.slice(2);
const client = new Client({ name: "spike", version: "0.0.0" }, { versionNegotiation: { mode } });
await client.connect(new StreamableHTTPClientTransport(new URL(url)));
const { tools } = await client.listTools();
console.log("protocol:", client.getNegotiatedProtocolVersion?.() ?? "?");
console.log("tools:", JSON.stringify(tools.map(({ name, description, annotations, inputSchema }) => ({ name, description, annotations, inputSchema })), null, 1));
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  console.log(name, JSON.stringify(args), "->", JSON.stringify(r));
};
await call("AgentApi_CreateProject_send", { input: { projectId, name: "Spike" } });
await call("AgentApi_CreateTask_send", { input: { projectId, title: "first" } });
await call("AgentApi_CreateTask_send", { input: { projectId, title: "sub", parentId: "t-1" } });
await call("AgentApi_CreateTask_send", { input: { projectId, title: "bad", parentId: "t-9" } });
await client.close();
