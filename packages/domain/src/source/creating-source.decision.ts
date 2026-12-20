import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { attribution } from "../activity/provenance.ts";
import { knownPeople } from "../people/known-people.ts";
import { Project } from "../project/project.aggregate.ts";
import { CreateSource, SourceAlreadyExists, SourceCreated } from "./create-source.command.ts";
import { existingProjects, projectKeys } from "./linked-projects.ts";
import { Source } from "./source.aggregate.ts";
import { sourceKey } from "./source.id.ts";
import { checkSourceAccess } from "./source-access.ts";

export class CreatingSource extends Domain.Decision(CreateSource, {
  reads: { source: Source, projects: Project },
  keyOf: (cmd) => ({
    source: sourceKey(cmd.spaceId, cmd.sourceId),
    projects: projectKeys(cmd.spaceId, cmd.projectIds ?? []),
  }),
  decide: Effect.fn(function* ({ source, projects }, cmd) {
    yield* checkSourceAccess(cmd.spaceId);
    if (source.state._tag !== "Unborn")
      return yield* new SourceAlreadyExists({ sourceId: cmd.sourceId });
    return [
      source.record(
        new SourceCreated({
          name: cmd.name,
          kind: cmd.kind,
          projectIds: yield* existingProjects(projects, cmd.spaceId, cmd.projectIds ?? []),
          personIds: yield* knownPeople(cmd.personIds ?? []),
          ...(yield* attribution(cmd)),
        }),
      ),
    ];
  }),
}) {}
