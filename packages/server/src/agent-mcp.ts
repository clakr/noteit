import * as DomainAi from "@alchemy.run/domain/Ai";
import { AgentApi, AgentCalls } from "@noteit/domain/agent-api.api";

/** The Agent Api's tools, one per call agents can make, for an MCP transport to serve. */
export const AgentMcp = DomainAi.toMcp(AgentApi, { expose: AgentCalls });
