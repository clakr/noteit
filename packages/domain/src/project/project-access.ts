import * as Effect from "effect/Effect";
import { CurrentActor } from "../current-actor.context.ts";
import type { UserId } from "../user/user.id.ts";
import { NoAccess } from "./no-access.rejection.ts";

export const checkProjectAccess = Effect.fnUntraced(function* (spaceId: UserId) {
  const actor = yield* CurrentActor;
  if (actor.userId !== spaceId) {
    return yield* new NoAccess({ spaceId, yourUserId: actor.userId });
  }
});
