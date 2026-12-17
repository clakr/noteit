import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import SpikeWorker from "./src/worker.ts";

// Local only: run with `alchemy dev`. Never deploy this stack.
export default Alchemy.Stack(
  "NoteitSpike",
  {
    providers: Layer.mergeAll(Cloudflare.providers(), DomainCloudflare.providers()),
    state: Alchemy.localState(),
  },
  Effect.gen(function* () {
    const worker = yield* SpikeWorker;
    return { url: worker.url.as<string>() };
  }),
);
