import * as Effect from "effect/Effect";
import { CurrentActor } from "../current-actor.context.ts";
import { NoAccess } from "../project/no-access.rejection.ts";
import type { UserId } from "../user/user.id.ts";

/**
 * Whether the current actor may use the people directory of a space: only
 * the space's own user. Unlike project access, shared projects won't widen
 * it, since a directory belongs to its user, not to a project.
 */
export const checkPeopleAccess = Effect.fnUntraced(function* (spaceId: UserId) {
  const actor = yield* CurrentActor;
  if (actor.userId !== spaceId) {
    return yield* new NoAccess({ spaceId, yourUserId: actor.userId });
  }
});
