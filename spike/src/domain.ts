import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export const ProjectId = Schema.String.pipe(Schema.brand("ProjectId"));
export const TaskId = Schema.String;

export class ProjectCreated extends Domain.Event("ProjectCreated", { name: Schema.String }) {}
export class TaskCreated extends Domain.Event("TaskCreated", {
  taskId: TaskId,
  title: Schema.String,
  parentId: Schema.NullOr(TaskId),
}) {}

export class ProjectExists extends Domain.Rejection("ProjectExists") {}
export class NoSuchProject extends Domain.Rejection("NoSuchProject") {}
export class NoSuchParent extends Domain.Rejection("NoSuchParent", { parentId: TaskId }) {}

export class CreateProject extends Domain.Command(
  "CreateProject",
  {
    input: { projectId: ProjectId, name: Schema.String },
    events: [ProjectCreated],
    rejects: [ProjectExists],
  },
  { description: "Create a project." },
) {}

export class CreateTask extends Domain.Command(
  "CreateTask",
  {
    input: { projectId: ProjectId, title: Schema.String, parentId: Schema.optional(TaskId) },
    events: [TaskCreated],
    rejects: [NoSuchProject, NoSuchParent],
    reply: { taskId: TaskId },
  },
  { description: "Create a task in a project, optionally under a parent task." },
) {}

const Task = Schema.Struct({ title: Schema.String, parentId: Schema.NullOr(TaskId) });
const ProjectState = Schema.Union([
  Schema.TaggedStruct("None", {}),
  Schema.TaggedStruct("Active", {
    name: Schema.String,
    tasks: Schema.Record(Schema.String, Task),
    lastTaskId: Schema.NullOr(TaskId),
  }),
]);

export class Project extends Domain.Aggregate("Project", {
  id: ProjectId,
  state: ProjectState,
  initial: { _tag: "None" },
  commands: [CreateProject, CreateTask],
  keyOf: (cmd) => cmd.projectId,
  decide: {
    CreateProject: (s, cmd) =>
      s._tag !== "None" ? new ProjectExists() : [new ProjectCreated({ name: cmd.name })],
    CreateTask: (s, cmd) => {
      if (s._tag !== "Active") return new NoSuchProject();
      const parentId = cmd.parentId ?? null;
      if (parentId !== null && !(parentId in s.tasks)) return new NoSuchParent({ parentId });
      const taskId = `t-${Object.keys(s.tasks).length + 1}`;
      return [new TaskCreated({ taskId, title: cmd.title, parentId })];
    },
  },
  evolve: {
    ProjectCreated: (_, e) => ({ _tag: "Active" as const, name: e.name, tasks: {}, lastTaskId: null }),
    TaskCreated: (s, e) =>
      s._tag === "Active"
        ? { ...s, tasks: { ...s.tasks, [e.taskId]: { title: e.title, parentId: e.parentId } }, lastTaskId: e.taskId }
        : s,
  },
  reply: { CreateTask: (s) => ({ taskId: s._tag === "Active" ? (s.lastTaskId ?? "") : "" }) },
}) {}

export class Noteit extends Domain.Model("Noteit", { aggregates: [Project] }) {}

export class AgentApi extends Domain.Api("AgentApi", {
  model: Noteit,
  commands: ["CreateProject", "CreateTask"],
}) {}
