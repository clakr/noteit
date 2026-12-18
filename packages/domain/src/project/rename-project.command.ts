import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { InProject } from "./project.id.ts";

export class ProjectRenamed extends Domain.Event("ProjectRenamed", {
  name: Schema.NonEmptyString,
  actor: Actor,
}) {}

export class RenameProject extends Domain.Command(
  "RenameProject",
  {
    middleware: [Session],
    input: { ...InProject, name: Schema.NonEmptyString },
    events: [ProjectRenamed],
    rejects: [NoAccess, NoSuchProject],
  },
  {
    description: toolDescription("Rename a project.", {
      spaceId: "<your userId>",
      projectId: "<project id>",
      name: "<new name>",
    }),
  },
) {}
