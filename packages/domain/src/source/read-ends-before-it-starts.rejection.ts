import * as Domain from "@alchemy.run/domain";
import { ReadSpan } from "./read-span.ts";

export class ReadEndsBeforeItStarts extends Domain.Rejection("ReadEndsBeforeItStarts", ReadSpan, {
  description:
    "to is before from, in a read or in a cited range. Send the first message as from and the last message as to; they may be equal.",
}) {}
