import * as Domain from "@alchemy.run/domain";
import { Noteit } from "./Noteit.model.ts";

export class AgentApi extends Domain.Api(
  "AgentApi",
  {
    model: Noteit,
    commands: ["CreateProject"],
    views: [],
    streams: [],
    queries: [],
  },
  { description: "noteit for agents: projects and their tasks." },
) {}
