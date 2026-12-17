import * as Effect from "effect/Effect";
import { CurrentActor } from "../CurrentActor.context.ts";
import type { UserId } from "../User/User.id.ts";
import { NoAccess } from "./NoAccess.rejection.ts";

/**
 * Whether the current actor may use the projects in a space. The one place
 * that decides it: only the space's own user, until shared projects let a
 * project's members in too (ADR 0004).
 */
export const checkProjectAccess = Effect.fnUntraced(function* (spaceId: UserId) {
  const actor = yield* CurrentActor;
  if (actor.userId !== spaceId) {
    return yield* new NoAccess({ spaceId, yourUserId: actor.userId });
  }
});
