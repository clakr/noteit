import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as Schema from "effect/Schema";
import { CurrentActor } from "./current-actor.context.ts";

export class Unauthorized extends Schema.TaggedError<Unauthorized>()(
  "Unauthorized",
  {},
  {
    description:
      "Not signed in. Sign in through OAuth and send the access token as a Bearer token.",
  },
) {}

export class Session extends RpcMiddleware.Service<Session, { provides: CurrentActor }>()(
  "noteit/Session",
  {
    error: Unauthorized,
  },
) {}
