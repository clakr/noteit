import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { UserId } from "./user/user.id.ts";

export const AgentClient = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.String,
});
export type AgentClient = typeof AgentClient.Type;

export const Actor = Schema.Struct({
  userId: UserId,
  client: Schema.NullOr(AgentClient),
});
export type Actor = typeof Actor.Type;

export class CurrentActor extends Domain.RequestContext<CurrentActor>()(
  "noteit/CurrentActor",
  Actor,
) {}

export const currentSpace = Effect.gen(function* () {
  const actor = yield* CurrentActor;
  return actor.userId;
});
