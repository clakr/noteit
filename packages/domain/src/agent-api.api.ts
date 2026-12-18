import * as Domain from "@alchemy.run/domain";
import { Noteit } from "./noteit.model.ts";

export class AgentApi extends Domain.Api(
  "AgentApi",
  {
    model: Noteit,
    commands: ["CreateProject"],
    views: [],
    streams: [],
    queries: ["WhoAmI"],
  },
  { description: "noteit for agents: your projects. Start with WhoAmI to learn your userId." },
) {}
