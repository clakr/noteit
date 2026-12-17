import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import { Noteit } from "@noteit/domain/Noteit.model";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { NoteitFetch } from "./NoteitFetch.ts";

const NoteitLive = Noteit.layer(Layer.empty).pipe(Layer.provide(DomainCloudflare.layerDurableObjects()));

export default class NoteitWorker extends Cloudflare.Worker<NoteitWorker>()(
  "NoteitWorker",
  {
    main: import.meta.url,
    observability: { enabled: true, logs: { enabled: true, invocationLogs: true } },
  },
  Effect.gen(function* () {
    return { fetch: yield* NoteitFetch };
  }).pipe(Effect.provide(NoteitLive)),
) {}
