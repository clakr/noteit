import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { attribution } from "../activity/provenance.ts";
import { Project, taskIn } from "../project/project.aggregate.ts";
import { projectKey } from "../project/project.id.ts";
import { NoSuchTask } from "../task/no-such-task.rejection.ts";
import { LogRead, ReadLogged, SourceKindHasNoReads } from "./log-read.command.ts";
import { ReadEndsBeforeItStarts } from "./read-ends-before-it-starts.rejection.ts";
import { activeSource, Source } from "./source.aggregate.ts";
import { sourceKey } from "./source.id.ts";
import { hasReads } from "./source-kind.ts";
import { SourceNotLinkedToProject } from "./unlink-source-from-project.command.ts";

export class LoggingRead extends Domain.Decision(LogRead, {
  reads: { source: Source, project: Project },
  keyOf: (cmd) => ({
    source: sourceKey(cmd.spaceId, cmd.sourceId),
    project: projectKey(cmd.spaceId, cmd.projectId),
  }),
  decide: Effect.fn(function* ({ source, project }, cmd) {
    const active = yield* activeSource(source.state, cmd);
    if (!active.projectIds.includes(cmd.projectId))
      return yield* new SourceNotLinkedToProject({
        sourceId: cmd.sourceId,
        projectId: cmd.projectId,
        projectIds: active.projectIds,
      });
    if (!hasReads(active.kind))
      return yield* new SourceKindHasNoReads({ sourceId: cmd.sourceId, kind: active.kind });
    if (DateTime.isGreaterThan(cmd.from, cmd.to))
      return yield* new ReadEndsBeforeItStarts({ from: cmd.from, to: cmd.to });
    if (cmd.forTaskId !== undefined) {
      if (project.state._tag !== "Active") return yield* new NoSuchTask({ taskId: cmd.forTaskId });
      yield* taskIn(project.state, cmd.forTaskId);
    }
    return [
      source.record(
        new ReadLogged({
          projectId: cmd.projectId,
          from: cmd.from,
          to: cmd.to,
          ...(cmd.forTaskId === undefined ? {} : { forTaskId: cmd.forTaskId }),
          ...(yield* attribution(cmd)),
        }),
      ),
    ];
  }),
}) {}
