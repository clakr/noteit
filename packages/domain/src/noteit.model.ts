import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { Project } from "./project/project.aggregate.ts";
import { LoginIdentity } from "./user/login-identity.aggregate.ts";
import { WhoAmI, WhoAmILive } from "./user/who-am-i.query.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project, LoginIdentity],
  queries: [WhoAmI],
}) {}

export const NoteitHandlers = Layer.mergeAll(WhoAmILive);
