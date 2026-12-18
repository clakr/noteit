import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { UserId } from "../user/user.id.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { checkProjectAccess } from "./project-access.ts";
import { ProjectList, ProjectSummary } from "./project-list.view.ts";

export class ListProjects extends Domain.Query(
  "ListProjects",
  {
    input: { spaceId: UserId },
    success: Schema.Struct({ projects: Schema.Array(ProjectSummary) }),
    waitsFor: [ProjectList],
    middleware: [Session],
    rejects: [NoAccess],
  },
  {
    description: toolDescription("List the projects in your space, oldest first.", {
      spaceId: "<your userId>",
    }),
  },
) {}

export const ListProjectsLive = ListProjects.toLayer(
  Effect.gen(function* () {
    const lists = yield* ProjectList;
    return Effect.fn(function* ({ spaceId }) {
      yield* checkProjectAccess(spaceId);
      const list = yield* lists.get(spaceId).pipe(Effect.orDie);
      return { projects: Option.match(list, { onNone: () => [], onSome: (l) => l.projects }) };
    });
  }),
);
