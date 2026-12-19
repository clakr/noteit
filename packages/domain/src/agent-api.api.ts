import * as Domain from "@alchemy.run/domain";
import { Noteit } from "./noteit.model.ts";

/** Everything agents can call. MCP and the CLI both serve exactly these. */
export const AgentCalls = [
  "WhoAmI",
  "ListProjects",
  "ProjectOutline",
  "CreateProject",
  "RenameProject",
  "CreateSection",
  "RenameSection",
  "ReorderSections",
  "CreateTask",
  "EditTask",
  "MoveTask",
  "StartTask",
  "StopTask",
  "CompleteTask",
  "ReopenTask",
  "SetTaskPriority",
  "UntriagedTasks",
  "TaskActivityLog",
] as const;

export class AgentApi extends Domain.Api(
  "AgentApi",
  {
    model: Noteit,
    commands: [
      "CreateProject",
      "RenameProject",
      "CreateSection",
      "RenameSection",
      "ReorderSections",
      "CreateTask",
      "EditTask",
      "MoveTask",
      "StartTask",
      "StopTask",
      "CompleteTask",
      "ReopenTask",
      "SetTaskPriority",
    ],
    views: [],
    streams: [],
    queries: ["WhoAmI", "ListProjects", "ProjectOutline", "UntriagedTasks", "TaskActivityLog"],
  },
  {
    description:
      'noteit for agents: your projects, sections and tasks. Arguments go under "input". ' +
      "Start with WhoAmI to learn your userId, which is the spaceId every other call takes.",
  },
) {}
