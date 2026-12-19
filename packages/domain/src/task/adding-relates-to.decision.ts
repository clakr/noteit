import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { attribution } from "../activity/provenance.ts";
import { changeableTask, Project, taskIn } from "../project/project.aggregate.ts";
import { AddRelatesTo, RelatesToAdded } from "./add-relates-to.command.ts";
import { RelatedToItself } from "./related-to-itself.rejection.ts";
import { linkedProject, linkedProjects } from "./relates-to-link.ts";
import { lateOn } from "./late-note.ts";
import { sameTask } from "./task-ref.ts";

/**
 * Links two tasks with relatesTo on both of their projects at once (ADR
 * 0005), so each task lists the other and neither link exists without the
 * other.
 */
export class AddingRelatesTo extends Domain.Decision(AddRelatesTo, {
  reads: { projects: Project },
  keyOf: linkedProjects,
  decide: Effect.fn(function* ({ projects }, cmd) {
    const own = yield* linkedProject(projects, cmd.spaceId, cmd.projectId);
    const task = yield* changeableTask(own.project, cmd.taskId);
    const self = { projectId: cmd.projectId, taskId: cmd.taskId };
    if (sameTask(self, cmd.related)) return yield* new RelatedToItself({ taskId: cmd.taskId });
    const other = yield* linkedProject(projects, cmd.spaceId, cmd.related.projectId);
    const related = yield* taskIn(other.project, cmd.related.taskId);
    if (task.relatesTo.some((r) => sameTask(r, cmd.related))) return [];
    const by = yield* attribution(cmd);
    return [
      own.read.record(new RelatesToAdded({ taskId: cmd.taskId, related: cmd.related, ...by })),
      other.read.record(
        new RelatesToAdded({
          taskId: cmd.related.taskId,
          related: self,
          ...lateOn(related),
          ...by,
        }),
      ),
    ];
  }),
}) {}
