import * as Domain from "@alchemy.run/domain";
import { ProjectId } from "./project.id.ts";

export class NoSuchProject extends Domain.Rejection(
  "NoSuchProject",
  { projectId: ProjectId },
  {
    description:
      "There is no project with this projectId in this space. Find yours with ListProjects, or create it with CreateProject.",
  },
) {}
