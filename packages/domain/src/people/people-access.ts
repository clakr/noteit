import * as Effect from "effect/Effect";
import { CurrentActor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import type { UserId } from "../user/user.id.ts";

export const checkPeopleAccess = Effect.fnUntraced(function* (spaceId: UserId) {
  const actor = yield* CurrentActor;
  if (actor.userId !== spaceId) {
    return yield* new NoAccess({ spaceId, yourUserId: actor.userId });
  }
});
