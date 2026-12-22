import * as Cloudflare from "@alchemy.run/cloudflare";
import * as DomainCloudflare from "@alchemy.run/domain/Cloudflare";
import * as NodeServices from "@effect/platform-node/NodeServices";
import NoteitWorker from "@noteit/server/noteit-worker";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

const buildWebApp = Effect.gen(function* () {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const exitCode = yield* spawner.exitCode(
    ChildProcess.make("pnpm", ["--filter", "@noteit/web", "run", "build"], {
      stdout: "inherit",
      stderr: "inherit",
    }),
  );
  if (exitCode !== 0) return yield* Effect.die(`The web app's build exited with ${exitCode}`);
}).pipe(Effect.orDie, Effect.provide(NodeServices.layer));

export default Alchemy.Stack(
  "Noteit",
  {
    providers: Layer.mergeAll(Cloudflare.providers(), DomainCloudflare.providers()),
    state: Alchemy.localState(),
  },
  Effect.gen(function* () {
    yield* buildWebApp;
    const worker = yield* NoteitWorker;
    return { url: worker.url.as<string>() };
  }),
);
