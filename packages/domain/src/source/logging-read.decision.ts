import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { attribution } from "../activity/provenance.ts";
import { Project, startedOnRead, taskInProject } from "../project/project.aggregate.ts";
import { projectKey } from "../project/project.id.ts";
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
    const forTask =
      cmd.forTaskId === undefined ? undefined : yield* taskInProject(project.state, cmd.forTaskId);
    const attributed = yield* attribution(cmd);
    const started = forTask === undefined ? [] : yield* startedOnRead(forTask, attributed);
    return [
      source.record(
        new ReadLogged({
          projectId: cmd.projectId,
          from: cmd.from,
          to: cmd.to,
          ...(cmd.forTaskId === undefined ? {} : { forTaskId: cmd.forTaskId }),
          ...attributed,
        }),
      ),
      ...started.map((event) => project.record(event)),
    ];
  }),
}) {}
