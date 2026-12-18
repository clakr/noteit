import * as Domain from "@alchemy.run/domain";
import { SectionId } from "./section.id.ts";

export class NoSuchSection extends Domain.Rejection(
  "NoSuchSection",
  { sectionId: SectionId },
  {
    description:
      "This project has no section with this sectionId. Use a section of the same project, or create it with CreateSection.",
  },
) {}
