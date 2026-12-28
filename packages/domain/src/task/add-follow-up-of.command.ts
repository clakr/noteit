import * as Domain from "@alchemy.run/domain";
import { CitationRejections, Provenance, RecordedProvenance } from "../activity/provenance.ts";
import { Actor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import { NoSuchProject } from "../project/no-such-project.rejection.ts";
import { InProject } from "../project/project.id.ts";
import { LateNote } from "./late-note.ts";
import { WriteMiddleware } from "../rejection-recorder.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { FollowUpKind } from "./follow-up.ts";
import { NoSuchTask } from "./no-such-task.rejection.ts";
import { RelatedToItself } from "./related-to-itself.rejection.ts";
import { TaskIsCompleted } from "./task-is-completed.rejection.ts";
import { TaskNotInProject } from "./task-not-in-project.rejection.ts";
import { TaskId } from "./task.id.ts";

export class FollowUpOfAdded extends Domain.Event("FollowUpOfAdded", {
  taskId: TaskId,
  of: TaskId,
  kind: FollowUpKind,
  ...LateNote,
  actor: Actor,
  ...RecordedProvenance,
}) {}

export class AddFollowUpOf extends Domain.Command(
  "AddFollowUpOf",
  {
    middleware: WriteMiddleware,
    input: { ...InProject, taskId: TaskId, of: TaskId, kind: FollowUpKind, ...Provenance },
    events: [FollowUpOfAdded],
    rejects: [
      NoAccess,
      NoSuchProject,
      NoSuchTask,
      TaskIsCompleted,
      TaskNotInProject,
      RelatedToItself,
      ...CitationRejections,
    ],
  },
  {
    description: toolDescription(
      "Record that taskId is a follow-up of another task in the same project (of), and why (kind). " +
        "It enforces nothing. A task can follow up several; adding one it already has changes its kind. of may be completed.",
      "relations",
      {
        spaceId: "<your userId>",
        projectId: "<project id>",
        taskId: "<follow-up task id>",
        of: "<task id it follows up>",
        kind: "split",
        source: { sourceId: "<source id>" },
      },
    ),
  },
) {}
