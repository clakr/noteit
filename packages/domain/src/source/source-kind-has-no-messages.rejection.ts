import * as Domain from "@alchemy.run/domain";
import { SourceId } from "./source.id.ts";
import { SourceKind } from "./source-kind.ts";

export class SourceKindHasNoMessages extends Domain.Rejection(
  "SourceKindHasNoMessages",
  { sourceId: SourceId, kind: SourceKind },
  {
    description:
      "Only a citation of a whatsapp source takes a range of messages. kind is the cited source's kind: cite it by sourceId alone.",
  },
) {}
