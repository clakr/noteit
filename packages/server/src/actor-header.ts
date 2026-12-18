import { Actor } from "@noteit/domain/current-actor.context";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

/**
 * The header the OAuth layer sets, after checking the request's access token,
 * to tell the Api's session middleware who the actor is. It overwrites any
 * value a client sent, and only requests with a valid token reach the Api.
 */
export const ActorHeader = "x-noteit-actor";

const ActorJson = Schema.fromJsonString(Actor);

export const encodeActor: (actor: Actor) => string = Schema.encodeSync(ActorJson);

export const decodeActor = (value: string | undefined): Option.Option<Actor> =>
  value === undefined ? Option.none() : Schema.decodeUnknownOption(ActorJson)(value);
