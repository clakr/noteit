import * as Domain from "@alchemy.run/domain";
import { SourceId } from "./source.id.ts";

export class NoSuchSource extends Domain.Rejection(
  "NoSuchSource",
  { sourceId: SourceId },
  {
    description:
      "There is no source with this sourceId in this space. Find yours with ListSources, or create it with CreateSource.",
  },
) {}
