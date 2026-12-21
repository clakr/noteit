import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import { CurrentActor } from "./current-actor.context.ts";
import { KnownPeople } from "./known-people.context.ts";
import { PeopleList } from "./people/people-list.view.ts";
import { RejectionRecorder } from "./rejection-recorder.middleware.ts";
import { HarnessSessionLookup } from "./harness-session.middleware.ts";
import { Session } from "./session.middleware.ts";
import { SourceLookup } from "./source-lookup.middleware.ts";

export class PeopleLookup extends RpcMiddleware.Service<
  PeopleLookup,
  { provides: KnownPeople; requires: CurrentActor }
>()("noteit/PeopleLookup") {}

export const PeopleWriteMiddleware = [
  Session,
  HarnessSessionLookup,
  SourceLookup,
  PeopleLookup,
  RejectionRecorder,
] as const;

export const PeopleLookupLive = Layer.effect(
  PeopleLookup,
  Effect.gen(function* () {
    const lists = yield* PeopleList;
    return Effect.fn(function* (effect) {
      const actor = yield* CurrentActor;
      const list = yield* lists.get(actor.userId).pipe(Effect.orDie);
      const known = Option.match(list, {
        onNone: () => [],
        onSome: (l) => l.people.map((person) => person.personId),
      });
      return yield* Effect.provideService(effect, KnownPeople, known);
    });
  }),
);
