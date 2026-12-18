import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { ListProjects, ListProjectsLive } from "./project/list-projects.query.ts";
import { Project } from "./project/project.aggregate.ts";
import { ProjectOutline, ProjectOutlineLive } from "./project/project-outline.query.ts";
import { ProjectList } from "./project/project-list.view.ts";
import { UntriagedTasks, UntriagedTasksLive } from "./task/untriaged-tasks.query.ts";
import { LoginIdentity } from "./user/login-identity.aggregate.ts";
import { WhoAmI, WhoAmILive } from "./user/who-am-i.query.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project, LoginIdentity],
  views: [ProjectList],
  queries: [WhoAmI, ListProjects, ProjectOutline, UntriagedTasks],
}) {}

export const NoteitHandlers = Layer.mergeAll(
  WhoAmILive,
  ListProjectsLive,
  ProjectOutlineLive,
  UntriagedTasksLive,
);
