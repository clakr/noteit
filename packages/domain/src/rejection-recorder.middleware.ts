import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import type { CurrentActor } from "./current-actor.context.ts";
import { Session } from "./session.middleware.ts";

export class RejectionRecorder extends RpcMiddleware.Service<
  RejectionRecorder,
  { requires: CurrentActor }
>()("noteit/RejectionRecorder") {}

export const WriteMiddleware = [Session, RejectionRecorder] as const;
