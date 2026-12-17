// Usage: node scripts/call-mcp.ts <mcp url> <projectId> [auto|legacy]
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const [url, projectId, mode = "auto"] = process.argv.slice(2);
if (url === undefined || projectId === undefined) throw new Error("usage: call-mcp.ts <mcp url> <projectId> [auto|legacy]");

const client = new Client({ name: "noteit-probe", version: "0.0.0" }, { versionNegotiation: { mode: mode as "auto" } });
await client.connect(new StreamableHTTPClientTransport(new URL(url)));
console.log("protocol:", client.getNegotiatedProtocolVersion?.());
console.log("tools:", (await client.listTools()).tools.map((tool) => tool.name));
const result = await client.callTool({
  name: "AgentApi_CreateProject_send",
  arguments: { input: { projectId, name: "Probe project" } },
});
console.log("CreateProject:", JSON.stringify(result.structuredContent ?? result.content));
await client.close();
