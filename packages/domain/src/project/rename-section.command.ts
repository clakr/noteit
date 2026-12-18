import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Actor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { NoAccess } from "./no-access.rejection.ts";
import { NoSuchProject } from "./no-such-project.rejection.ts";
import { NoSuchSection } from "./no-such-section.rejection.ts";
import { InProject } from "./project.id.ts";
import { SectionId } from "./section.id.ts";

export class SectionRenamed extends Domain.Event("SectionRenamed", {
  sectionId: SectionId,
  name: Schema.NonEmptyString,
  actor: Actor,
}) {}

export class RenameSection extends Domain.Command(
  "RenameSection",
  {
    middleware: [Session],
    input: { ...InProject, sectionId: SectionId, name: Schema.NonEmptyString },
    events: [SectionRenamed],
    rejects: [NoAccess, NoSuchProject, NoSuchSection],
  },
  {
    description: toolDescription("Rename a section.", {
      spaceId: "<your userId>",
      projectId: "<project id>",
      sectionId: "<section id>",
      name: "<new name>",
    }),
  },
) {}
