import * as Domain from "@alchemy.run/domain";
import { SessionReference } from "./session-reference.ts";

export class HarnessSession extends Domain.RequestContext<HarnessSession>()(
  "noteit/HarnessSession",
  SessionReference,
) {}
