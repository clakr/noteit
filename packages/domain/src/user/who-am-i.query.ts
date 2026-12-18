import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Actor, CurrentActor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";

export class WhoAmI extends Domain.Query(
  "WhoAmI",
  {
    input: {},
    success: Actor,
    middleware: [Session],
  },
  {
    description:
      "Who you are signed in as: your userId and your agent client. Every command takes your userId in its input.",
  },
) {}

export const WhoAmILive = WhoAmI.toLayer(
  Effect.succeed(
    Effect.fnUntraced(function* () {
      return yield* CurrentActor;
    }),
  ),
);
