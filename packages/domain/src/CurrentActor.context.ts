import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "./User/User.id.ts";

export const AgentClient = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.String,
});
export type AgentClient = typeof AgentClient.Type;

/** Who makes a write: a user, or one of that user's agent clients. */
export const Actor = Schema.Struct({
  userId: UserId,
  client: Schema.NullOr(AgentClient),
});
export type Actor = typeof Actor.Type;

export class CurrentActor extends Domain.RequestContext<CurrentActor>()("noteit/CurrentActor", Actor) {}
