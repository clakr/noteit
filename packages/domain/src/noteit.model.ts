import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { RejectedWrites } from "./activity/rejected-writes.aggregate.ts";
import { TaskActivity } from "./activity/task-activity.view.ts";
import { TaskActivityLog, TaskActivityLogLive } from "./activity/task-activity-log.query.ts";
import { ListProjects, ListProjectsLive } from "./project/list-projects.query.ts";
import { Project } from "./project/project.aggregate.ts";
import { ProjectOutline, ProjectOutlineLive } from "./project/project-outline.query.ts";
import { ProjectList } from "./project/project-list.view.ts";
import { UntriagedTasks, UntriagedTasksLive } from "./task/untriaged-tasks.query.ts";
import { LoginIdentity } from "./user/login-identity.aggregate.ts";
import { WhoAmI, WhoAmILive } from "./user/who-am-i.query.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project, LoginIdentity, RejectedWrites],
  views: [ProjectList, TaskActivity],
  queries: [WhoAmI, ListProjects, ProjectOutline, UntriagedTasks, TaskActivityLog],
}) {}

export const NoteitHandlers = Layer.mergeAll(
  WhoAmILive,
  ListProjectsLive,
  ProjectOutlineLive,
  UntriagedTasksLive,
  TaskActivityLogLive,
);
