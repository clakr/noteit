import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { ProjectId } from "../project/project.id.ts";
import { UserId } from "../user/user.id.ts";
import { TaskId } from "./task.id.ts";

export class TaskIndexed extends Domain.Event("TaskIndexed", {
  taskId: TaskId,
  projectId: ProjectId,
}) {}

export class TaskIndex extends Domain.Aggregate("TaskIndex", {
  id: UserId,
  state: Schema.Struct({ projectOf: Schema.Record(TaskId, ProjectId) }),
  initial: { projectOf: {} },
  events: [TaskIndexed],
  evolve: {
    TaskIndexed: (index, e) => ({ projectOf: { ...index.projectOf, [e.taskId]: e.projectId } }),
  },
}) {}
