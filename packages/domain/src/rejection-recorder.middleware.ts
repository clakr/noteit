import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import type { CurrentActor } from "./current-actor.context.ts";
import { HarnessSessionLookup } from "./harness-session.middleware.ts";
import { Session } from "./session.middleware.ts";
import { SourceLookup } from "./source-lookup.middleware.ts";

export class RejectionRecorder extends RpcMiddleware.Service<
  RejectionRecorder,
  { requires: CurrentActor }
>()("noteit/RejectionRecorder") {}

export const WriteMiddleware = [
  Session,
  HarnessSessionLookup,
  SourceLookup,
  RejectionRecorder,
] as const;
