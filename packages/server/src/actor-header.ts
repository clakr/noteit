import { Actor } from "@noteit/domain/current-actor.context";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export const ActorHeader = "x-noteit-actor";

const ActorJson = Schema.fromJsonString(Actor);

export const encodeActor: (actor: Actor) => string = Schema.encodeSync(ActorJson);

export const decodeActor = (value: string | undefined): Option.Option<Actor> =>
  value === undefined ? Option.none() : Schema.decodeUnknownOption(ActorJson)(value);
