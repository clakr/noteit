import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance } from "../activity/provenance.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { ManyMatches } from "../text/many-matches.rejection.ts";
import { NoMatch } from "../text/no-match.rejection.ts";
import { FindAndReplace } from "../text/replace-text.ts";
import { toolDescription } from "../tool-description.ts";
import { TaskDescriptionEdited } from "./edit-task.command.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskId } from "./task.id.ts";

export class ReplaceInDescription extends Domain.Command(
  "ReplaceInDescription",
  {
    middleware: WriteMiddleware,
    input: {
      ...InProject,
      ...Provenance,
      taskId: TaskId,
      ...FindAndReplace,
    },
    events: [TaskDescriptionEdited],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      NoMatch,
      ManyMatches,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Find and replace text in a task's Markdown description, for a small change without sending the whole description. " +
        "find is exact and case-sensitive, and must match once unless replaceAll is true. The previous description is kept.",
      "notes",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<task id>",
        find: "<exact text to change>",
        replace: "<new text>",
        source: { sourceId: "<source id>" },
      },
      { takesMarkdown: true },
    ),
  },
) {}
