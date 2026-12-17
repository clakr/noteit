import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { Project } from "./Project/Project.aggregate.ts";
import { LoginIdentity } from "./User/LoginIdentity.aggregate.ts";
import { WhoAmI, WhoAmILive } from "./User/WhoAmI.query.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project, LoginIdentity],
  queries: [WhoAmI],
}) {}

export const NoteitHandlers = Layer.mergeAll(WhoAmILive);
