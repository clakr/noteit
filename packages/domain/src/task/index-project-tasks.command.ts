import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance } from "../activity/provenance.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { TaskIndexed } from "./task-index.aggregate.ts";

export class IndexProjectTasks extends Domain.Command(
  "IndexProjectTasks",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, ...Provenance },
    events: [TaskIndexed],
    rejects: [NoAccess, NoSuchProject, ...CitationRejections],
  },
  {
    description: toolDescription(
      "Temporary: record each task of a project in your space's task index. Tasks already in it are left as they are.",
      { spaceId: "<your userId>", projectId: "<project id>", source: { sourceId: "<source id>" } },
    ),
  },
) {}
