import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { CurrentActor } from "./current-actor.context.ts";
import { CitedSource } from "./source/cited-source.context.ts";
import { Source } from "./source/source.aggregate.ts";
import { SourceId, sourceKey } from "./source/source.id.ts";
import { SourceLookup } from "./source-lookup.middleware.ts";

const CitingPayload = Schema.Struct({
  input: Schema.Struct({
    source: Schema.optionalKey(Schema.Struct({ sourceId: SourceId })),
  }),
});

export const SourceLookupLive = Layer.effect(
  SourceLookup,
  Effect.gen(function* () {
    const sources = yield* Source;
    return Effect.fn(function* (effect, { payload }) {
      const { input } = yield* Schema.decodeUnknownEffect(CitingPayload)(payload).pipe(
        Effect.orDie,
      );
      const actor = yield* CurrentActor;
      const citation = input.source;
      const cited =
        citation === undefined
          ? null
          : yield* sources
              .get(sourceKey(actor.userId, citation.sourceId))
              .pipe(
                Effect.map((state) =>
                  state._tag === "Active"
                    ? { sourceId: citation.sourceId, kind: state.kind }
                    : null,
                ),
              );
      return yield* Effect.provideService(effect, CitedSource, cited);
    });
  }),
);
