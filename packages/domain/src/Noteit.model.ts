import * as Domain from "@alchemy.run/domain";
import { Project } from "./Project/Project.aggregate.ts";

export class Noteit extends Domain.Model("Noteit", {
  aggregates: [Project],
}) {}
