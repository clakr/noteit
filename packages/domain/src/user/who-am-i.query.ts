import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Actor, CurrentActor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";

export class WhoAmI extends Domain.Query(
  "WhoAmI",
  {
    input: {},
    success: Actor,
    middleware: [Session],
  },
  {
    description: toolDescription(
      "Who you are signed in as: your userId and your agent client. " +
        "Your userId is the spaceId every other call takes.",
      {},
    ),
  },
) {}

export const WhoAmILive = WhoAmI.toLayer(
  Effect.succeed(
    Effect.fnUntraced(function* () {
      return yield* CurrentActor;
    }),
  ),
);
