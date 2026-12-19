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
  "CreatePerson",
  "ListPeople",
  "FindPeople",
  "SetRequestedBy",
  "AddWaitingOn",
  "ClearWaitingOn",
  "WaitingByPerson",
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
      "CreatePerson",
      "SetRequestedBy",
      "AddWaitingOn",
      "ClearWaitingOn",
    ],
    views: [],
    streams: [],
    queries: [
      "WhoAmI",
      "ListProjects",
      "ProjectOutline",
      "UntriagedTasks",
      "TaskActivityLog",
      "ListPeople",
      "FindPeople",
      "WaitingByPerson",
    ],
  },
  {
    description:
      'noteit for agents: your projects, sections, tasks and people. Arguments go under "input". ' +
      "Start with WhoAmI to learn your userId, which is the spaceId every other call takes.",
  },
) {}
