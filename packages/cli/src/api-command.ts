import { toCli } from "@alchemy.run/domain/Cli";
import { AgentApi, AgentCalls } from "@noteit/domain/agent-api.api";

export const apiCommand = toCli(AgentApi, { name: "api", expose: AgentCalls });
