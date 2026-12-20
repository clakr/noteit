import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { attribution } from "../activity/provenance.ts";
import { Project } from "../project/project.aggregate.ts";
import { projectKey } from "../project/project.id.ts";
import { LinkSourceToProject, SourceLinkedToProject } from "./link-source-to-project.command.ts";
import { existingProjects } from "./linked-projects.ts";
import { activeSource, Source } from "./source.aggregate.ts";
import { sourceKey } from "./source.id.ts";

export class LinkingSourceToProject extends Domain.Decision(LinkSourceToProject, {
  reads: { source: Source, project: Project },
  keyOf: (cmd) => ({
    source: sourceKey(cmd.spaceId, cmd.sourceId),
    project: projectKey(cmd.spaceId, cmd.projectId),
  }),
  decide: Effect.fn(function* ({ source, project }, cmd) {
    const active = yield* activeSource(source.state, cmd);
    yield* existingProjects([project], cmd.spaceId, [cmd.projectId]);
    if (active.projectIds.includes(cmd.projectId)) return [];
    return [
      source.record(
        new SourceLinkedToProject({ projectId: cmd.projectId, ...(yield* attribution(cmd)) }),
      ),
    ];
  }),
}) {}
