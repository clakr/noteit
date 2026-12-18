import { CurrentActor } from "@noteit/domain/current-actor.context";
import { Session, Unauthorized } from "@noteit/domain/session.middleware";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { ActorHeader, decodeActor } from "./actor-header.ts";

/** The actor the OAuth layer put in {@link ActorHeader}; without one, the request is refused. */
export const SessionLive = Layer.succeed(Session, (effect, { headers }) =>
  Option.match(decodeActor(headers[ActorHeader]), {
    onNone: () => Effect.fail(new Unauthorized()),
    onSome: (actor) => Effect.provideService(effect, CurrentActor, actor),
  }),
);
