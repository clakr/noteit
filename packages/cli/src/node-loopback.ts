import { createServer } from "node:http";
import { HttpStatus } from "@noteit/domain/http-status";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import { LoginFailed, type Loopback } from "./oauth-client.ts";

const AnyFreePort = 0;

const page = `<!doctype html><meta charset="utf-8"><title>noteit</title>
<p>You can close this tab and go back to the terminal.</p>`;

export const NodeLoopback = Effect.gen(function* () {
  const landed = yield* Deferred.make<URLSearchParams, LoginFailed>();
  const server = yield* Effect.acquireRelease(
    Effect.callback<ReturnType<typeof createServer>>((resume) => {
      const server = createServer((request, response) => {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        if (url.pathname !== "/callback") {
          response.writeHead(HttpStatus.NotFound).end();
          return;
        }
        response.writeHead(HttpStatus.Ok, { "content-type": "text/html; charset=utf-8" }).end(page);
        Deferred.doneUnsafe(landed, Effect.succeed(url.searchParams));
      });
      server.listen(AnyFreePort, "127.0.0.1", () => resume(Effect.succeed(server)));
    }),
    (server) => Effect.sync(() => server.close()),
  );
  const address = server.address();
  if (address === null || typeof address === "string")
    return yield* Effect.die("The loopback server is not listening on a TCP port.");
  const { port } = address;
  const loopback: Loopback = {
    redirectUri: `http://127.0.0.1:${port}/callback`,
    callback: Deferred.await(landed).pipe(
      Effect.timeoutOrElse({
        duration: "5 minutes",
        orElse: () =>
          Effect.fail(new LoginFailed({ message: "Timed out waiting for the browser sign-in." })),
      }),
    ),
  };
  return loopback;
});
