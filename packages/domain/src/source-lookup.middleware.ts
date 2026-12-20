import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import type { CurrentActor } from "./current-actor.context.ts";
import type { CitedSource } from "./source/cited-source.context.ts";

export class SourceLookup extends RpcMiddleware.Service<
  SourceLookup,
  { provides: CitedSource; requires: CurrentActor }
>()("noteit/SourceLookup") {}
