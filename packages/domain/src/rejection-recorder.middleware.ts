import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import type { CurrentActor } from "./current-actor.context.ts";
import { Session } from "./session.middleware.ts";
import { SourceLookup } from "./source-lookup.middleware.ts";

export class RejectionRecorder extends RpcMiddleware.Service<
  RejectionRecorder,
  { requires: CurrentActor }
>()("noteit/RejectionRecorder") {}

export const WriteMiddleware = [Session, SourceLookup, RejectionRecorder] as const;
