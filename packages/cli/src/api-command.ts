import { toCli } from "@alchemy.run/domain/Cli";
import { AgentApi, AgentCalls } from "@noteit/domain/agent-api.api";

/** `noteit api …`: one subcommand per call agents can make, the same calls MCP serves. */
export const apiCommand = toCli(AgentApi, { name: "api", expose: AgentCalls });
