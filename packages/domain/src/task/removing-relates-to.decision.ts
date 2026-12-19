import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { attribution } from "../activity/provenance.ts";
import { changeableTask, Project } from "../project/project.aggregate.ts";
import { linkedProject, linkedProjects } from "./relates-to-link.ts";
import { NotRelatedTo, RelatesToRemoved, RemoveRelatesTo } from "./remove-relates-to.command.ts";
import { sameTask } from "./task-ref.ts";

/** Removes a relatesTo link from both of its tasks' projects at once (ADR 0005). */
export class RemovingRelatesTo extends Domain.Decision(RemoveRelatesTo, {
  reads: { projects: Project },
  keyOf: linkedProjects,
  decide: Effect.fn(function* ({ projects }, cmd) {
    const own = yield* linkedProject(projects, cmd.spaceId, cmd.projectId);
    const task = yield* changeableTask(own.project, cmd.taskId);
    if (!task.relatesTo.some((r) => sameTask(r, cmd.related)))
      return yield* new NotRelatedTo({
        taskId: cmd.taskId,
        related: cmd.related,
        relatesTo: task.relatesTo,
      });
    const self = { projectId: cmd.projectId, taskId: cmd.taskId };
    const other = yield* linkedProject(projects, cmd.spaceId, cmd.related.projectId);
    const by = yield* attribution(cmd);
    return [
      own.read.record(new RelatesToRemoved({ taskId: cmd.taskId, related: cmd.related, ...by })),
      other.read.record(new RelatesToRemoved({ taskId: cmd.related.taskId, related: self, ...by })),
    ];
  }),
}) {}
