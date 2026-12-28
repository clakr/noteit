import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Actor, CurrentActor } from "../current-actor.context.ts";
import { Session } from "../session.middleware.ts";
import { toolDescription } from "../tool-description.ts";
import { CopiedProfile } from "./profile.ts";
import { UserProfile } from "./user-profile.view.ts";

const Me = Schema.Struct({ ...Actor.fields, profile: Schema.optionalKey(CopiedProfile) });

export class WhoAmI extends Domain.Query(
  "WhoAmI",
  {
    input: {},
    success: Me,
    middleware: [Session],
  },
  {
    description: toolDescription(
      "Who you are signed in as: your userId, your agent client and, when known, your profile " +
        "(display name, handle, public email and avatar URL from your login provider). " +
        "Your userId is the spaceId every write takes.",
      null,
      {},
    ),
  },
) {}

export const WhoAmILive = WhoAmI.toLayer(
  Effect.gen(function* () {
    const profiles = yield* UserProfile;
    return Effect.fnUntraced(function* () {
      const actor = yield* CurrentActor;
      const known = yield* profiles.get(actor.userId).pipe(Effect.orDie);
      return Option.match(
        Option.flatMapNullishOr(known, ({ profile }) => profile),
        {
          onNone: () => actor,
          onSome: (profile) => ({ ...actor, profile }),
        },
      );
    });
  }),
);
